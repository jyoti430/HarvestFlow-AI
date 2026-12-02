"""Keep hashes of rotated refresh tokens for replay detection.

Revision ID: 0002_refresh_history
Revises: 0001_initial_auth
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_refresh_history"
down_revision: Union[str, None] = "0001_initial_auth"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "auth_sessions",
        sa.Column(
            "refresh_token_history",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_auth_sessions_refresh_token_history",
        "auth_sessions",
        ["refresh_token_history"],
        postgresql_using="gin",
    )


def downgrade() -> None:
    op.drop_index("ix_auth_sessions_refresh_token_history", table_name="auth_sessions")
    op.drop_column("auth_sessions", "refresh_token_history")
