"""SQLAlchemy engine, session factory, and FastAPI request dependency."""

from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    """Create one process-wide engine without connecting until it is used."""
    return create_database_engine(get_settings().require_database_url())


def create_database_engine(database_url: str) -> Engine:
    """Build an engine for the configured URL; separate to test without PostgreSQL."""
    return create_engine(database_url, pool_pre_ping=True)


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    """Return the shared factory; callers still receive a new Session per request."""
    return sessionmaker(
        bind=get_engine(),
        autoflush=False,
        expire_on_commit=False,
    )


def get_db() -> Generator[Session, None, None]:
    """Yield one database session and always close it after the request."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()
