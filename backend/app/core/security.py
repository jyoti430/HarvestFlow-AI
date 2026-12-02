"""Password hashing and signed access-token helpers."""

from datetime import datetime, timedelta, timezone
from hashlib import sha256
import secrets
from uuid import UUID

import jwt
from pwdlib import PasswordHash

from app.core.config import get_settings

password_hash = PasswordHash.recommended()
_dummy_password_hash = password_hash.hash(secrets.token_urlsafe(24))


def hash_password(password: str) -> str:
    """Hash a password with the configured modern Argon2id hasher."""
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    """Verify against either a user hash or a dummy hash for timing consistency."""
    return password_hash.verify(password, hashed)


def verify_unknown_user_password(password: str) -> None:
    """Spend password-verification work when a login email does not exist."""
    password_hash.verify(password, _dummy_password_hash)


def create_access_token(user_id: UUID) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": str(user_id),
            "type": "access",
            "iat": now,
            "exp": now + timedelta(minutes=settings.access_token_minutes),
            "iss": settings.jwt_issuer,
            "aud": settings.jwt_audience,
            "jti": secrets.token_urlsafe(16),
        },
        settings.require_jwt_secret(),
        algorithm="HS256",
    )


def decode_access_token(token: str) -> UUID:
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.require_jwt_secret(),
        algorithms=["HS256"],
        issuer=settings.jwt_issuer,
        audience=settings.jwt_audience,
        options={"require": ["sub", "type", "iat", "exp", "iss", "aud", "jti"]},
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Invalid token type")
    return UUID(payload["sub"])


def create_refresh_token() -> str:
    """Create a high-entropy opaque token; only its SHA-256 hash is persisted."""
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    return sha256(token.encode("utf-8")).hexdigest()


def create_csrf_token() -> str:
    return secrets.token_urlsafe(32)
