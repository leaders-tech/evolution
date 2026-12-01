"""Store and load saved simulation worlds (the sim_runs table).

Edit this file when the sim_runs table or its queries change.
Copy this file as a starting point when you add queries for another table.
"""

from __future__ import annotations

import json
from typing import Any

import aiosqlite

from backend.db.connection import utc_now_text

# The list query never selects state_json or snapshot, so listing stays fast even with big saves.
SUMMARY_COLUMNS = "id, name, tick, population, colony_count, size_bytes, created_at"


def row_to_summary(row: aiosqlite.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "tick": row["tick"],
        "population": row["population"],
        "colony_count": row["colony_count"],
        "size_bytes": row["size_bytes"],
        "created_at": row["created_at"],
    }


async def list_runs(db: aiosqlite.Connection, user_id: int) -> list[dict[str, Any]]:
    cursor = await db.execute(
        f"""
        SELECT {SUMMARY_COLUMNS}
        FROM sim_runs
        WHERE user_id = ?
        ORDER BY id DESC
        """,
        (user_id,),
    )
    rows = await cursor.fetchall()
    return [row_to_summary(row) for row in rows]


async def count_runs(db: aiosqlite.Connection, user_id: int) -> int:
    cursor = await db.execute("SELECT COUNT(*) FROM sim_runs WHERE user_id = ?", (user_id,))
    row = await cursor.fetchone()
    return int(row[0]) if row else 0


async def get_run(db: aiosqlite.Connection, user_id: int, run_id: int) -> dict[str, Any] | None:
    cursor = await db.execute(
        f"""
        SELECT {SUMMARY_COLUMNS}, state_json, snapshot
        FROM sim_runs
        WHERE id = ? AND user_id = ?
        """,
        (run_id, user_id),
    )
    row = await cursor.fetchone()
    if row is None:
        return None
    run = row_to_summary(row)
    run["state"] = json.loads(row["state_json"])
    run["snapshot"] = bytes(row["snapshot"])
    return run


async def create_run(
    db: aiosqlite.Connection,
    user_id: int,
    name: str,
    tick: int,
    population: int,
    colony_count: int,
    state_json: str,
    snapshot: bytes,
) -> dict[str, Any]:
    cursor = await db.execute(
        f"""
        INSERT INTO sim_runs (user_id, name, tick, population, colony_count, state_json, snapshot, size_bytes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING {SUMMARY_COLUMNS}
        """,
        (user_id, name, tick, population, colony_count, state_json, snapshot, len(state_json) + len(snapshot), utc_now_text()),
    )
    row = await cursor.fetchone()
    await db.commit()
    assert row is not None
    return row_to_summary(row)


async def delete_run(db: aiosqlite.Connection, user_id: int, run_id: int) -> bool:
    cursor = await db.execute("DELETE FROM sim_runs WHERE id = ? AND user_id = ?", (run_id, user_id))
    await db.commit()
    return cursor.rowcount > 0
