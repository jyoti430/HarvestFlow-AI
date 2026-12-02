"""Live PostgreSQL auth integration test using one isolated temporary account."""

from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
import unittest
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.core.database import get_engine, get_session_factory
from app.core.security import hash_refresh_token, verify_password
from app.main import app
from app.models import AuthSession, User


ORIGIN = "http://localhost:5173"


class PostgresAuthenticationIntegrationTests(unittest.TestCase):
    """Exercise authentication through FastAPI against configured PostgreSQL."""

    def setUp(self) -> None:
        self.email = f"phase1c-pg-{uuid4().hex}@example.com"
        self.password = "Postgres-integration-password-2026!"
        self.client = TestClient(app)
        self.client.headers.update({"Origin": ORIGIN})
        csrf = self.client.get("/api/v1/auth/csrf")
        self.assertEqual(csrf.status_code, 200)
        self.csrf = csrf.json()["csrf_token"]
        csrf_cookie = self._cookie_from_headers(csrf.headers.get_list("set-cookie"), "csrf_token")
        self.assertFalse(csrf_cookie["httponly"])
        self.assertFalse(csrf_cookie["secure"])
        self.assertEqual(csrf_cookie["samesite"].lower(), "lax")

    @staticmethod
    def _cookie_from_headers(headers: list[str], name: str):
        cookies = SimpleCookie()
        for header in headers:
            cookies.load(header)
        return cookies[name]

    def tearDown(self) -> None:
        self.client.close()
        factory = get_session_factory()
        with factory() as db:
            user = db.scalar(select(User).where(User.email == self.email))
            if user is not None:
                db.query(AuthSession).filter(AuthSession.user_id == user.id).delete(
                    synchronize_session=False
                )
                db.delete(user)
                db.commit()
        get_engine().dispose()

    def _post(self, path: str, payload: dict | None = None, *, origin: str = ORIGIN):
        headers = {"Origin": origin, "X-CSRF-Token": self.csrf}
        return self.client.post(path, headers=headers, json=payload)

    def test_registration_login_rotation_replay_logout_and_constraints(self) -> None:
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)
        missing_csrf = self.client.post(
            "/api/v1/auth/register",
            headers={"Origin": ORIGIN},
            json={"full_name": "Postgres Test Farmer", "email": self.email, "password": self.password},
        )
        self.assertEqual(missing_csrf.status_code, 403)
        self.assertEqual(
            self._post(
                "/api/v1/auth/register",
                {"full_name": "Postgres Test Farmer", "email": self.email, "password": self.password},
                origin="https://untrusted.example",
            ).status_code,
            403,
        )

        registration = self._post(
            "/api/v1/auth/register",
            {"full_name": "Postgres Test Farmer", "email": self.email, "password": self.password},
        )
        self.assertEqual(registration.status_code, 201, registration.json())
        self.assertEqual(set(registration.json()), {"id", "full_name", "email", "created_at"})
        for cookie_name in ("access_token", "refresh_token"):
            auth_cookie = self._cookie_from_headers(
                registration.headers.get_list("set-cookie"), cookie_name
            )
            self.assertTrue(auth_cookie["httponly"])
            self.assertFalse(auth_cookie["secure"])
            self.assertEqual(auth_cookie["samesite"].lower(), "lax")
        duplicate = self._post(
            "/api/v1/auth/register",
            {
                "full_name": "Postgres Test Farmer",
                "email": self.email.upper(),
                "password": self.password,
            },
        )
        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 200)

        factory = get_session_factory()
        with factory() as db:
            user = db.scalar(select(User).where(User.email == self.email))
            self.assertIsNotNone(user)
            self.assertTrue(user.password_hash.startswith("$argon2id$"))
            self.assertTrue(verify_password(self.password, user.password_hash))

        wrong_password = self._post(
            "/api/v1/auth/login", {"email": self.email, "password": "incorrect-password"}
        )
        self.assertEqual(wrong_password.status_code, 401)
        login = self._post(
            "/api/v1/auth/login", {"email": self.email, "password": self.password}
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 200)

        # Re-authentication rotates the client to a new session; exercise refresh
        # on that session and verify PostgreSQL stores only hashes.
        initial_login_refresh = self.client.cookies.get("refresh_token")
        refreshed = self._post("/api/v1/auth/refresh")
        self.assertEqual(refreshed.status_code, 200)
        rotated_refresh = self.client.cookies.get("refresh_token")
        self.assertNotEqual(initial_login_refresh, rotated_refresh)
        with factory() as db:
            session = db.scalar(
                select(AuthSession).where(
                    AuthSession.refresh_token_hash == hash_refresh_token(rotated_refresh)
                )
            )
            self.assertIsNotNone(session)
            self.assertEqual(session.refresh_token_history, [hash_refresh_token(initial_login_refresh)])
            self.assertNotIn(initial_login_refresh, session.refresh_token_history)

        self.client.cookies.set("refresh_token", initial_login_refresh)
        replay = self._post("/api/v1/auth/refresh")
        self.assertEqual(replay.status_code, 401)
        with factory() as db:
            session = db.scalar(
                select(AuthSession).where(
                    AuthSession.refresh_token_hash == hash_refresh_token(rotated_refresh)
                )
            )
            self.assertIsNotNone(session.revoked_at)
        self.client.cookies.set("refresh_token", rotated_refresh)
        self.assertEqual(self._post("/api/v1/auth/refresh").status_code, 401)

        # Create a fresh session, then verify logout revokes its current refresh.
        self.client.cookies.clear()
        csrf = self.client.get("/api/v1/auth/csrf")
        self.csrf = csrf.json()["csrf_token"]
        self.assertEqual(
            self._post("/api/v1/auth/login", {"email": self.email, "password": self.password}).status_code,
            200,
        )
        logout_refresh = self.client.cookies.get("refresh_token")
        self.assertEqual(self._post("/api/v1/auth/logout").status_code, 204)
        with factory() as db:
            logout_session = db.scalar(
                select(AuthSession).where(
                    AuthSession.refresh_token_hash == hash_refresh_token(logout_refresh)
                )
            )
            self.assertIsNotNone(logout_session.revoked_at)

            # A check-constraint failure must roll back cleanly without affecting
            # the test user or any unrelated records.
            invalid_session = AuthSession(
                user_id=logout_session.user_id,
                refresh_token_hash="not-a-64-character-hash",
                expires_at=datetime.now(timezone.utc) + timedelta(days=1),
            )
            db.add(invalid_session)
            with self.assertRaises(IntegrityError):
                db.commit()
            db.rollback()
            self.assertEqual(
                db.scalar(select(func.count()).select_from(User).where(User.email == self.email)), 1
            )


if __name__ == "__main__":
    unittest.main()
