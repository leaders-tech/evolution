"""Create the sim_runs table for saved simulation worlds and remove the old starter notes table.

Edit this file only if this migration has not been used yet.
Create a new migration file instead when you need another schema change.
"""

from yoyo import step

steps = [
    step(
        """
        CREATE TABLE sim_runs (
            id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            tick INTEGER NOT NULL,
            population INTEGER NOT NULL,
            colony_count INTEGER NOT NULL,
            state_json TEXT NOT NULL,
            snapshot BLOB NOT NULL,
            size_bytes INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) STRICT
        """,
        "DROP TABLE sim_runs",
    ),
    step(
        "CREATE INDEX sim_runs_user_id ON sim_runs (user_id, id)",
        "DROP INDEX sim_runs_user_id",
    ),
    step(
        "DROP TABLE notes",
        """
        CREATE TABLE notes (
            id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL,
            text TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) STRICT
        """,
    ),
]
