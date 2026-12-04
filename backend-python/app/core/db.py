"""Read-only database access.

The service connects as `forma_readonly` (SELECT-only, default_transaction_read_only = on),
so it can never modify business data — Node owns all writes and the schema.
All queries use bound parameters via SQLAlchemy `text()`.
"""

from collections.abc import Iterator
from typing import Any

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import Connection

from .config import get_settings

_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = create_engine(
            get_settings().database_url,
            pool_size=5,
            max_overflow=5,
            pool_pre_ping=True,
            pool_recycle=1800,
            connect_args={"application_name": "forma-intelligence", "options": "-c default_transaction_read_only=on -c statement_timeout=8000"},
        )
    return _engine


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency yielding a pooled, read-only connection."""
    with get_engine().connect() as conn:
        yield conn


def rows(conn: Connection, sql: str, **params: Any) -> list[dict[str, Any]]:
    return [dict(r._mapping) for r in conn.execute(text(sql), params)]


def one(conn: Connection, sql: str, **params: Any) -> dict[str, Any]:
    result = conn.execute(text(sql), params).first()
    return dict(result._mapping) if result else {}
