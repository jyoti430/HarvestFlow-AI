"""Isolated tests for SQLAlchemy models and request-scoped sessions."""

from datetime import datetime, timedelta, timezone
from unittest import TestCase
from unittest.mock import Mock, patch
from uuid import UUID

from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core import database
from app.models import AuthSession, Base, User


class DatabaseModelTests(TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite+pysqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.factory = sessionmaker(bind=self.engine, expire_on_commit=False)
        self.session = self.factory()

    def tearDown(self) -> None:
        self.session.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_user_and_auth_session_relationship_round_trip(self) -> None:
        user = User(
            full_name="Jyoti Yadav",
            email="jyoti@example.test",
            password_hash="$argon2id$test-hash",
        )
        auth_session = AuthSession(
            refresh_token_hash="a" * 64,
            expires_at=datetime.now(timezone.utc) + timedelta(days=7),
        )
        user.auth_sessions.append(auth_session)
        self.session.add(user)
        self.session.commit()

        self.assertIsInstance(user.id, UUID)
        self.assertEqual(auth_session.user_id, user.id)
        self.assertEqual(auth_session.user.email, "jyoti@example.test")
        self.assertEqual(user.auth_sessions, [auth_session])
        self.assertTrue(inspect(User).relationships.auth_sessions)
        self.assertTrue(inspect(AuthSession).relationships.user)

    def test_email_uniqueness_is_enforced_by_the_database(self) -> None:
        self.session.add(
            User(full_name="Farmer One", email=" Farmer@Example.Test ", password_hash="hash-one")
        )
        self.session.commit()
        self.assertEqual(self.session.query(User).one().email, "farmer@example.test")
        self.session.add(
            User(full_name="Farmer Two", email="farmer@example.test", password_hash="hash-two")
        )

        with self.assertRaises(IntegrityError):
            self.session.commit()
        self.session.rollback()

    def test_missing_required_user_fields_are_rejected_by_database(self) -> None:
        self.session.add(User(full_name="Missing email", password_hash="hash"))
        with self.assertRaises(IntegrityError):
            self.session.commit()
        self.session.rollback()

    def test_required_columns_and_timezone_metadata_are_enforced(self) -> None:
        user_columns = {column.name: column for column in User.__table__.columns}
        session_columns = {column.name: column for column in AuthSession.__table__.columns}
        for name in ("full_name", "email", "password_hash", "created_at", "updated_at"):
            self.assertFalse(user_columns[name].nullable, name)
        for name in ("user_id", "refresh_token_hash", "created_at", "expires_at"):
            self.assertFalse(session_columns[name].nullable, name)
        self.assertTrue(user_columns["created_at"].type.timezone)
        self.assertTrue(user_columns["updated_at"].type.timezone)
        for name in ("created_at", "expires_at", "revoked_at", "last_used_at"):
            self.assertTrue(session_columns[name].type.timezone, name)
        self.assertTrue(session_columns["revoked_at"].nullable)
        self.assertTrue(session_columns["last_used_at"].nullable)

    def test_session_has_unique_refresh_hash_and_user_indexes(self) -> None:
        indexes = {index.name: index for index in AuthSession.__table__.indexes}
        self.assertTrue(indexes["uq_auth_sessions_refresh_token_hash"].unique)
        self.assertIn("ix_auth_sessions_user_id", indexes)
        self.assertIn("ix_auth_sessions_expires_at", indexes)


class DatabaseDependencyTests(TestCase):
    def test_request_dependency_closes_session_after_use(self) -> None:
        session = Mock(spec=Session)
        factory = Mock(return_value=session)
        with patch("app.core.database.get_session_factory", return_value=factory):
            dependency = database.get_db()
            self.assertIs(next(dependency), session)
            with self.assertRaises(StopIteration):
                next(dependency)

        session.close.assert_called_once_with()

    def test_engine_enables_connection_pre_ping(self) -> None:
        engine = database.create_database_engine("sqlite+pysqlite:///:memory:")
        try:
            self.assertTrue(engine.pool._pre_ping)
        finally:
            engine.dispose()
