"""Alembic configuration and migration-chain tests without database access."""

from io import StringIO
from pathlib import Path
from unittest import TestCase

from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory

from app.models import Base


BACKEND_DIR = Path(__file__).resolve().parents[1]


class AlembicConfigurationTests(TestCase):
    def setUp(self) -> None:
        self.output = StringIO()
        self.config = Config(BACKEND_DIR / "alembic.ini", output_buffer=self.output)
        self.config.attributes["database_url"] = (
            "postgresql+psycopg://localhost/harvestflow"
        )

    def test_migration_chain_adds_refresh_replay_history(self) -> None:
        script = ScriptDirectory.from_config(self.config)
        self.assertEqual(script.get_heads(), ["0002_refresh_history"])
        self.assertEqual(script.get_current_head(), "0002_refresh_history")
        self.assertIn("users", Base.metadata.tables)
        self.assertIn("auth_sessions", Base.metadata.tables)
        self.assertEqual(set(Base.metadata.tables), {"users", "auth_sessions"})

    def test_migrations_render_postgresql_sql_offline(self) -> None:
        command.upgrade(self.config, "head", sql=True)
        sql = self.output.getvalue()
        self.assertIn("CREATE TABLE users", sql)
        self.assertIn("CREATE TABLE auth_sessions", sql)
        self.assertIn("uq_users_email_normalized", sql)
        self.assertIn("lower(email)", sql)
        self.assertIn("email = lower(email)", sql)
        self.assertIn("uq_auth_sessions_refresh_token_hash", sql)
        self.assertIn("ON DELETE CASCADE", sql)
        self.assertIn("refresh_token_history", sql)
        self.assertIn("USING gin", sql)
