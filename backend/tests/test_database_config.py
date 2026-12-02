"""Configuration validation tests that never connect to a database."""

from os import environ
from unittest import TestCase
from unittest.mock import patch

from pydantic import SecretStr, ValidationError

from app.core.config import Settings


class DatabaseSettingsTests(TestCase):
    def test_database_url_is_optional_until_database_backed_routes_are_used(self) -> None:
        with patch.dict(environ, {}, clear=True):
            settings = Settings(_env_file=None)
        self.assertIsNone(settings.database_url)

    def test_database_url_requires_the_psycopg_three_driver(self) -> None:
        with self.assertRaises(ValidationError) as error:
            Settings(
                _env_file=None,
                database_url="postgresql://farmer:local-password-sentinel@localhost/harvestflow",
            )
        self.assertNotIn("local-password-sentinel", str(error.exception))

    def test_database_url_is_secret_redacted_in_settings_repr(self) -> None:
        settings = Settings(
            _env_file=None,
            database_url=SecretStr("postgresql+psycopg://farmer:private@localhost/harvestflow"),
        )
        self.assertNotIn("private", repr(settings))
        self.assertEqual(
            settings.require_database_url(),
            "postgresql+psycopg://farmer:private@localhost/harvestflow",
        )

    def test_auth_secret_and_cookie_origin_policy_are_validated(self) -> None:
        with self.assertRaises(ValidationError):
            Settings(_env_file=None, jwt_secret_key="too-short")
        with self.assertRaises(ValidationError):
            Settings(_env_file=None, frontend_origins=["*"])
        with self.assertRaises(ValidationError):
            Settings(_env_file=None, environment="production", cookie_secure=False)
        with self.assertRaises(ValidationError):
            Settings(_env_file=None, cookie_samesite="invalid")
