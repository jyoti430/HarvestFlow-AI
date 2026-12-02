"""PostgreSQL-backed integration tests for farmer authentication.

Each test creates a uniquely named user and removes only that user's records.
These tests intentionally do not reset schemas or truncate shared tables.
"""

import unittest
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import get_db
from app.core.config import get_settings
from app.main import app
from app.models import AuthSession, Base


ORIGIN = "http://localhost:5173"


class AuthenticationApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.email = f"phase1c-{uuid4().hex}@example.com"
        self.password = "Farmer-test-password-2026!"
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.session_factory = sessionmaker(bind=self.engine, expire_on_commit=False)

        def test_db():
            with self.session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = test_db
        self.client = TestClient(app)
        self.client.headers.update({"Origin": ORIGIN})
        csrf = self.client.get("/api/v1/auth/csrf")
        self.assertEqual(csrf.status_code, 200)
        self.csrf = csrf.json()["csrf_token"]

    def tearDown(self) -> None:
        self.client.close()
        app.dependency_overrides.clear()
        self.engine.dispose()

    def _post_headers(self) -> dict[str, str]:
        return {"X-CSRF-Token": self.csrf}

    def _register(self):
        return self.client.post(
            "/api/v1/auth/register",
            headers=self._post_headers(),
            json={"full_name": "Test Farmer", "email": self.email, "password": self.password},
        )

    def test_registration_and_login_preserve_password_whitespace(self) -> None:
        password_with_spaces = f" {self.password} "
        registration = self.client.post(
            "/api/v1/auth/register",
            headers=self._post_headers(),
            json={
                "full_name": " Test Farmer ",
                "email": self.email,
                "password": password_with_spaces,
            },
        )
        self.assertEqual(registration.status_code, 201, registration.json())
        self.assertEqual(registration.json()["full_name"], "Test Farmer")

        trimmed_password_login = self.client.post(
            "/api/v1/auth/login",
            headers=self._post_headers(),
            json={"email": self.email, "password": self.password},
        )
        self.assertEqual(trimmed_password_login.status_code, 401)

        exact_password_login = self.client.post(
            "/api/v1/auth/login",
            headers=self._post_headers(),
            json={"email": self.email, "password": password_with_spaces},
        )
        self.assertEqual(exact_password_login.status_code, 200)

    def test_registration_login_authorization_and_logout(self) -> None:
        response = self._register()
        self.assertEqual(response.status_code, 201, response.json())
        self.assertEqual(response.json()["email"], self.email)
        self.assertNotIn("password", response.json())
        self.assertIn("httponly", response.headers.get("set-cookie", "").lower())
        access_cookie = self.client.cookies.get("access_token")

        duplicate = self.client.post(
            "/api/v1/auth/register",
            headers=self._post_headers(),
            json={
                "full_name": "Test Farmer",
                "email": self.email.upper(),
                "password": self.password,
            },
        )
        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 200)

        wrong_login = self.client.post(
            "/api/v1/auth/login",
            headers=self._post_headers(),
            json={"email": self.email, "password": "incorrect password"},
        )
        self.assertEqual(wrong_login.status_code, 401)
        login = self.client.post(
            "/api/v1/auth/login",
            headers=self._post_headers(),
            json={"email": self.email, "password": self.password},
        )
        self.assertEqual(login.status_code, 200)

        logout = self.client.post("/api/v1/auth/logout", headers=self._post_headers())
        self.assertEqual(logout.status_code, 204)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)
        # Logout revokes refresh but intentionally leaves an already issued short
        # access JWT valid if a caller retained it outside the cleared cookie jar.
        self.client.cookies.set("access_token", access_cookie)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 200)

    def test_refresh_rotates_and_reuse_revokes_session(self) -> None:
        register = self._register()
        self.assertEqual(register.status_code, 201, register.json())
        old_refresh = self.client.cookies.get("refresh_token")
        refresh = self.client.post("/api/v1/auth/refresh", headers=self._post_headers())
        self.assertEqual(refresh.status_code, 200)
        rotated_refresh = self.client.cookies.get("refresh_token")
        self.assertNotEqual(old_refresh, rotated_refresh)

        # Presenting the previous token indicates replay and revokes the session.
        self.client.cookies.set("refresh_token", old_refresh)
        replay = self.client.post("/api/v1/auth/refresh", headers=self._post_headers())
        self.assertEqual(replay.status_code, 401)
        self.client.cookies.set("refresh_token", rotated_refresh)
        after_replay = self.client.post("/api/v1/auth/refresh", headers=self._post_headers())
        self.assertEqual(after_replay.status_code, 401)

    def test_expired_refresh_session_is_rejected(self) -> None:
        self.assertEqual(self._register().status_code, 201)
        with self.session_factory() as db:
            session = db.query(AuthSession).one()
            now = datetime.now(timezone.utc)
            session.created_at = now - timedelta(days=8)
            session.expires_at = now - timedelta(seconds=1)
            db.commit()
        response = self.client.post("/api/v1/auth/refresh", headers=self._post_headers())
        self.assertEqual(response.status_code, 401)

    def test_expired_access_token_is_rejected(self) -> None:
        settings = get_settings()
        expired = jwt.encode(
            {
                "sub": str(uuid4()),
                "type": "access",
                "iat": datetime.now(timezone.utc) - timedelta(minutes=20),
                "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
                "iss": settings.jwt_issuer,
                "aud": settings.jwt_audience,
                "jti": uuid4().hex,
            },
            settings.require_jwt_secret(),
            algorithm="HS256",
        )
        self.client.cookies.set("access_token", expired)
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)

    def test_csrf_origin_and_validation_errors_do_not_leak_password(self) -> None:
        no_csrf = self.client.post(
            "/api/v1/auth/register",
            json={"full_name": "Test Farmer", "email": self.email, "password": self.password},
        )
        self.assertEqual(no_csrf.status_code, 403)

        mismatch = self.client.post(
            "/api/v1/auth/register",
            headers={"X-CSRF-Token": "incorrect"},
            json={"full_name": "Test Farmer", "email": self.email, "password": self.password},
        )
        self.assertEqual(mismatch.status_code, 403)

        self.client.headers["Origin"] = "https://untrusted.example"
        bad_origin = self.client.post(
            "/api/v1/auth/register",
            headers={"X-CSRF-Token": self.csrf},
            json={"full_name": "Test Farmer", "email": self.email, "password": self.password},
        )
        self.assertEqual(bad_origin.status_code, 403)
        self.client.headers["Origin"] = ORIGIN

        marker = "leakme7!"
        invalid = self.client.post(
            "/api/v1/auth/register",
            headers=self._post_headers(),
            json={"full_name": "Test Farmer", "email": self.email, "password": marker},
        )
        self.assertEqual(invalid.status_code, 422)
        self.assertNotIn(marker, invalid.text)


if __name__ == "__main__":
    unittest.main()
