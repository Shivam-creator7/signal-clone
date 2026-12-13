import sqlite3
import time
from contextlib import contextmanager

from fastapi import HTTPException
from sqlalchemy import create_engine, event, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import DATABASE_URL
from app.db.base import Base

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=NullPool if DATABASE_URL.startswith("sqlite") else None,
)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


@event.listens_for(engine, "connect")
def configure_sqlite(connection, _):
    connection.create_function("casefold", 1, str.casefold, deterministic=True)
    connection.execute("PRAGMA foreign_keys=ON")
    connection.execute("PRAGMA busy_timeout=5000")
    connection.execute("PRAGMA journal_mode=WAL")


PARTICIPANT_COLUMNS = {
    "left_sequence": "INTEGER",
    "departure": "JSON",
    "marked_unread": "BOOLEAN NOT NULL DEFAULT 0",
    "pinned_at": "DATETIME",
    "muted_until": "DATETIME",
    "archived_at": "DATETIME",
    "deleted_at": "DATETIME",
    "cleared_before_sequence": "INTEGER NOT NULL DEFAULT 0",
}


def initialize():
    import app.models  # noqa: F401

    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        for table, columns in {
            "group_details": {
                "timer": "INTEGER NOT NULL DEFAULT 0",
                "join_key": "VARCHAR",
                "allow_add": "BOOLEAN NOT NULL DEFAULT 0",
            },
            "messages": {
                "reactions": "JSON NOT NULL DEFAULT '{}'",
                "attachment": "JSON",
                "reply_to_id": "VARCHAR(36)",
                "timer": "INTEGER NOT NULL DEFAULT 0",
                "expires_at": "DATETIME",
            },
        }.items():
            present = {
                row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))
            }
            for col, ddl in columns.items():
                if col not in present:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}"))
        conn.execute(
            text("CREATE INDEX IF NOT EXISTS ix_expiring ON messages(expires_at)")
        )
        existing = {
            row[1]
            for row in conn.execute(
                text("PRAGMA table_info(conversation_participants)")
            )
        }
        for name, ddl in PARTICIPANT_COLUMNS.items():
            if name not in existing:
                conn.execute(
                    text(
                        f"ALTER TABLE conversation_participants ADD COLUMN {name} {ddl}"
                    )
                )


def get_db():
    with SessionLocal() as db:
        yield db


@contextmanager
def write(db):
    # Lock before reading membership or checking for an existing idempotency key.
    for attempt in range(2):
        try:
            db.execute(text("BEGIN IMMEDIATE"))
            break
        except OperationalError as exc:
            db.rollback()
            if getattr(exc.orig, "sqlite_errorcode", None) != sqlite3.SQLITE_BUSY:
                raise
            if attempt:
                raise HTTPException(503, "Database busy. Please retry.") from exc
            time.sleep(0.05)
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise
