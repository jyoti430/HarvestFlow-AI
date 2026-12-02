"""Database operations for registration, login, refresh, and logout."""

from datetime import datetime, timedelta, timezone
import secrets

from sqlalchemy import cast, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.dialects.postgresql import JSONB

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
    verify_unknown_user_password,
)
from app.models import AuthSession, User


class InvalidCredentials(Exception):
    """Raised for invalid login or refresh credentials."""


class DuplicateEmail(Exception):
    """Raised when a normalized email already belongs to an account."""


def register_user(db: Session, full_name: str, email: str, password: str) -> User:
    user = User(full_name=full_name, email=email, password_hash=hash_password(password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        existing_user = db.scalar(select(User.id).where(User.email == email.strip().lower()))
        if existing_user is not None:
            raise DuplicateEmail from exc
        raise
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        verify_unknown_user_password(password)
        raise InvalidCredentials
    if not verify_password(password, user.password_hash):
        raise InvalidCredentials
    return user


def _new_session(db: Session, user: User) -> tuple[str, str]:
    raw_refresh = create_refresh_token()
    now = datetime.now(timezone.utc)
    session = AuthSession(
        user_id=user.id,
        refresh_token_hash=hash_refresh_token(raw_refresh),
        expires_at=now + timedelta(days=get_settings().refresh_token_days),
    )
    db.add(session)
    db.commit()
    return create_access_token(user.id), raw_refresh


def create_login_session(db: Session, user: User) -> tuple[str, str]:
    return _new_session(db, user)


def rotate_refresh_session(db: Session, raw_token: str) -> tuple[User, str, str]:
    now = datetime.now(timezone.utc)
    token_hash = hash_refresh_token(raw_token)
    session = db.scalar(
        select(AuthSession).where(AuthSession.refresh_token_hash == token_hash).with_for_update()
    )
    if session is None:
        # A previously rotated token is evidence of replay. Revoke its whole session.
        if db.bind is not None and db.bind.dialect.name == "postgresql":
            session = db.scalar(
                select(AuthSession)
                .where(cast(AuthSession.refresh_token_history, JSONB).contains([token_hash]))
                .with_for_update()
            )
        else:
            # SQLite is only used for isolated endpoint tests. Production's
            # PostgreSQL JSONB containment query above is indexed and selective.
            session = next(
                (
                    candidate
                    for candidate in db.scalars(select(AuthSession)).all()
                    if token_hash in candidate.refresh_token_history
                ),
                None,
            )
        if session is not None:
            session.revoked_at = now
            db.commit()
        raise InvalidCredentials
    expires_at = session.expires_at
    # Some test/development SQLite drivers return timezone columns as naive;
    # PostgreSQL returns aware timestamps for the production schema.
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if session.revoked_at is not None or expires_at <= now:
        raise InvalidCredentials

    user = db.get(User, session.user_id)
    if user is None:
        raise InvalidCredentials

    next_token = create_refresh_token()
    session.refresh_token_history = [*session.refresh_token_history, session.refresh_token_hash]
    session.refresh_token_hash = hash_refresh_token(next_token)
    session.last_used_at = now
    db.commit()
    return user, create_access_token(user.id), next_token


def revoke_refresh_session(db: Session, raw_token: str | None) -> None:
    if not raw_token:
        return
    token_hash = hash_refresh_token(raw_token)
    session = db.scalar(
        select(AuthSession).where(AuthSession.refresh_token_hash == token_hash).with_for_update()
    )
    if session is not None and session.revoked_at is None:
        session.revoked_at = datetime.now(timezone.utc)
        db.commit()
