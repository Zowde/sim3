"""SQLite connection handling, transactions and table definitions."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "meeting_rooms.db"

# The CHECK constraints repeat the basic rules, so the database itself refuses
# invalid rows even if the application code has a bug.
# Dates are 'YYYY-MM-DD' and times 'HH:MM', so comparing them as text is correct.
SCHEMA = """
CREATE TABLE IF NOT EXISTS rooms (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT    NOT NULL UNIQUE CHECK (trim(name) <> ''),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    location TEXT    NOT NULL CHECK (trim(location) <> '')
);

CREATE TABLE IF NOT EXISTS room_equipment (
    room_id INTEGER NOT NULL REFERENCES rooms(id),
    name    TEXT    NOT NULL CHECK (trim(name) <> ''),
    PRIMARY KEY (room_id, name)
);

CREATE TABLE IF NOT EXISTS orders (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id      INTEGER NOT NULL REFERENCES rooms(id),
    title        TEXT    NOT NULL CHECK (trim(title) <> ''),
    organizer    TEXT    NOT NULL CHECK (trim(organizer) <> ''),
    participants INTEGER NOT NULL CHECK (participants > 0),
    date         TEXT    NOT NULL,
    start_time   TEXT    NOT NULL,
    end_time     TEXT    NOT NULL,
    CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_orders_date_room ON orders (date, room_id);
"""


@contextmanager
def connect(db_path):
    """Open a connection and always close it afterwards."""
    # isolation_level=None: we write BEGIN / COMMIT / ROLLBACK ourselves.
    conn = sqlite3.connect(db_path, isolation_level=None, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()


@contextmanager
def transaction(db_path):
    """Run a block atomically: commit if it succeeds, roll back on any error.

    BEGIN IMMEDIATE takes the write lock before reading, so two simultaneous
    requests cannot both find the same slot free.
    """
    with connect(db_path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        try:
            yield conn
            conn.execute("COMMIT")
        except BaseException:
            if conn.in_transaction:
                conn.execute("ROLLBACK")
            raise


def create_tables(db_path):
    with connect(db_path) as conn:
        conn.executescript(SCHEMA)
