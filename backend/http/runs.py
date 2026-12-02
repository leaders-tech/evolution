"""Handle the saved-world endpoints: list, get, save, and delete simulation runs of the logged-in user.

Edit this file when saving or loading simulation worlds changes (limits, fields, checks).
Copy this file as a starting point when you add another endpoint group for one table.
"""

from __future__ import annotations

import base64
import binascii
import json

from aiohttp import web

from backend.app_keys import DB
from backend.auth.access import require_user
from backend.db.sim_runs import count_runs, create_run, delete_run, get_run, list_runs
from backend.http.json_api import AppError, ok, read_json
from backend.http.middleware import require_allowed_origin

MAX_RUNS_PER_USER = 30
MAX_NAME_LENGTH = 80
# A world with 12000 creatures is about 10 MB.
MAX_STATE_BYTES = 3 * 1024 * 1024
MAX_SNAPSHOT_BYTES = 16 * 1024 * 1024
# The whole JSON request: base64 makes the snapshot about 4/3 bigger, plus the state JSON.
MAX_REQUEST_BYTES = 26 * 1024 * 1024


def _read_id(payload: dict) -> int:
    run_id = payload.get("id")
    if type(run_id) is not int:
        raise AppError(400, "bad_request", "Run id must be an integer.")
    return run_id


def _read_count(payload: dict, key: str) -> int:
    value = payload.get(key)
    if type(value) is not int or value < 0:
        raise AppError(400, "bad_request", f"{key} must be a whole number of 0 or more.")
    return value


async def runs_list(request: web.Request) -> web.Response:
    user = require_user(request)
    return ok({"runs": await list_runs(request.app[DB], user["id"])})


async def runs_get(request: web.Request) -> web.Response:
    user = require_user(request)
    payload = await read_json(request)
    run = await get_run(request.app[DB], user["id"], _read_id(payload))
    if run is None:
        raise AppError(404, "not_found", "Saved world does not exist.")
    run["snapshot"] = base64.b64encode(run["snapshot"]).decode("ascii")
    return ok({"run": run})


async def runs_save(request: web.Request) -> web.Response:
    require_allowed_origin(request)
    user = require_user(request)
    payload = await read_json(request)

    name = payload.get("name")
    if not isinstance(name, str) or not name.strip():
        raise AppError(400, "bad_request", "Name is required.")
    name = name.strip()[:MAX_NAME_LENGTH]
    tick = _read_count(payload, "tick")
    population = _read_count(payload, "population")
    colony_count = _read_count(payload, "colony_count")

    state = payload.get("state")
    if not isinstance(state, dict):
        raise AppError(400, "bad_request", "State must be a JSON object.")
    state_json = json.dumps(state, separators=(",", ":"))
    if len(state_json) > MAX_STATE_BYTES:
        raise AppError(413, "too_large", "This world is too big to save.")

    snapshot_text = payload.get("snapshot")
    if not isinstance(snapshot_text, str):
        raise AppError(400, "bad_request", "Snapshot must be base64 text.")
    try:
        snapshot = base64.b64decode(snapshot_text, validate=True)
    except binascii.Error, ValueError:
        raise AppError(400, "bad_request", "Snapshot must be base64 text.") from None
    if len(snapshot) > MAX_SNAPSHOT_BYTES:
        raise AppError(413, "too_large", "This world is too big to save.")

    db = request.app[DB]
    if await count_runs(db, user["id"]) >= MAX_RUNS_PER_USER:
        raise AppError(400, "too_many_runs", f"You can keep up to {MAX_RUNS_PER_USER} saved worlds. Delete an old one first.")
    run = await create_run(db, user["id"], name, tick, population, colony_count, state_json, snapshot)
    return ok({"run": run})


async def runs_delete(request: web.Request) -> web.Response:
    require_allowed_origin(request)
    user = require_user(request)
    payload = await read_json(request)
    run_id = _read_id(payload)
    if not await delete_run(request.app[DB], user["id"], run_id):
        raise AppError(404, "not_found", "Saved world does not exist.")
    return ok({"deleted": True, "id": run_id})


def setup_runs_routes(app: web.Application) -> None:
    app.router.add_post("/api/runs/list", runs_list)
    app.router.add_post("/api/runs/get", runs_get)
    app.router.add_post("/api/runs/save", runs_save)
    app.router.add_post("/api/runs/delete", runs_delete)
