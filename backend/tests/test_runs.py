"""Test the saved-world endpoints: save, list, get, delete, user isolation, and input limits.

Edit this file when saving or loading simulation runs changes.
Copy a test pattern here when you add tests for another feature that stores data per user.
"""

from __future__ import annotations

import base64

import pytest

from backend.http import runs as runs_module
from backend.tests.conftest import login

SNAPSHOT = bytes(range(256)) * 10


def run_body(**changes):
    body = {
        "name": "My world",
        "tick": 1200,
        "population": 345,
        "colony_count": 4,
        "state": {"version": 1, "tick": 1200, "colonies": [{"name": "Azure"}]},
        "snapshot": base64.b64encode(SNAPSHOT).decode("ascii"),
    }
    body.update(changes)
    return body


@pytest.mark.asyncio
async def test_save_list_get_delete(client, create_user, auth_headers) -> None:
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)

    save = await client.post("/api/runs/save", json=run_body(), headers=auth_headers)
    assert save.status == 200
    run = (await save.json())["data"]["run"]
    assert run["name"] == "My world"
    assert run["tick"] == 1200
    assert run["size_bytes"] > len(SNAPSHOT)

    listed = await client.post("/api/runs/list", json={})
    runs = (await listed.json())["data"]["runs"]
    assert [r["id"] for r in runs] == [run["id"]]
    assert "snapshot" not in runs[0]
    assert "state" not in runs[0]

    got = await client.post("/api/runs/get", json={"id": run["id"]})
    assert got.status == 200
    full = (await got.json())["data"]["run"]
    assert base64.b64decode(full["snapshot"]) == SNAPSHOT
    assert full["state"]["colonies"][0]["name"] == "Azure"

    deleted = await client.post("/api/runs/delete", json={"id": run["id"]}, headers=auth_headers)
    assert deleted.status == 200
    again = await client.post("/api/runs/get", json={"id": run["id"]})
    assert again.status == 404


@pytest.mark.asyncio
async def test_runs_are_private(client, create_user, auth_headers) -> None:
    await create_user("user", "user")
    await create_user("second", "second")
    await login(client, "user", "user", auth_headers)
    save = await client.post("/api/runs/save", json=run_body(), headers=auth_headers)
    run_id = (await save.json())["data"]["run"]["id"]

    await login(client, "second", "second", auth_headers)
    listed = await client.post("/api/runs/list", json={})
    assert (await listed.json())["data"]["runs"] == []
    assert (await client.post("/api/runs/get", json={"id": run_id})).status == 404
    assert (await client.post("/api/runs/delete", json={"id": run_id}, headers=auth_headers)).status == 404

    await login(client, "user", "user", auth_headers)
    assert (await client.post("/api/runs/get", json={"id": run_id})).status == 200


@pytest.mark.asyncio
@pytest.mark.parametrize("route", ["/api/runs/list", "/api/runs/get", "/api/runs/save", "/api/runs/delete"])
async def test_runs_require_login(client, auth_headers, route) -> None:
    response = await client.post(route, json={"id": 1}, headers=auth_headers)
    assert response.status == 401


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "changes",
    [
        {"name": ""},
        {"name": "   "},
        {"name": None},
        {"tick": -1},
        {"tick": "5"},
        {"tick": True},
        {"population": 1.5},
        {"colony_count": None},
        {"state": []},
        {"state": "text"},
        {"snapshot": "not base64 !!"},
        {"snapshot": 123},
    ],
)
async def test_save_rejects_bad_input(client, create_user, auth_headers, changes) -> None:
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    response = await client.post("/api/runs/save", json=run_body(**changes), headers=auth_headers)
    assert response.status == 400


@pytest.mark.asyncio
@pytest.mark.parametrize("run_id", [None, "1", 1.5, True])
async def test_run_id_must_be_an_integer(client, create_user, auth_headers, run_id) -> None:
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    for route in ["/api/runs/get", "/api/runs/delete"]:
        response = await client.post(route, json={"id": run_id}, headers=auth_headers)
        assert response.status == 400


@pytest.mark.asyncio
async def test_long_name_is_cut(client, create_user, auth_headers) -> None:
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    response = await client.post("/api/runs/save", json=run_body(name="x" * 500), headers=auth_headers)
    assert len((await response.json())["data"]["run"]["name"]) == 80


@pytest.mark.asyncio
async def test_too_big_snapshot_is_rejected(client, create_user, auth_headers, monkeypatch) -> None:
    monkeypatch.setattr(runs_module, "MAX_SNAPSHOT_BYTES", 100)
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    response = await client.post("/api/runs/save", json=run_body(), headers=auth_headers)
    assert response.status == 413


@pytest.mark.asyncio
async def test_too_big_state_is_rejected(client, create_user, auth_headers, monkeypatch) -> None:
    monkeypatch.setattr(runs_module, "MAX_STATE_BYTES", 10)
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    response = await client.post("/api/runs/save", json=run_body(), headers=auth_headers)
    assert response.status == 413


@pytest.mark.asyncio
async def test_saved_world_limit(client, create_user, auth_headers, monkeypatch) -> None:
    monkeypatch.setattr(runs_module, "MAX_RUNS_PER_USER", 2)
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    for _ in range(2):
        assert (await client.post("/api/runs/save", json=run_body(), headers=auth_headers)).status == 200
    response = await client.post("/api/runs/save", json=run_body(), headers=auth_headers)
    assert response.status == 400
    assert (await response.json())["error"]["code"] == "too_many_runs"


@pytest.mark.asyncio
async def test_big_request_body_is_accepted(client, create_user, auth_headers) -> None:
    """Real saves are a few MB; aiohttp's default 1 MiB limit would reject them."""
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    big = base64.b64encode(b"\x01" * (3 * 1024 * 1024)).decode("ascii")
    response = await client.post("/api/runs/save", json=run_body(snapshot=big), headers=auth_headers)
    assert response.status == 200


@pytest.mark.asyncio
async def test_save_requires_allowed_origin(client, create_user, auth_headers) -> None:
    await create_user("user", "user")
    await login(client, "user", "user", auth_headers)
    response = await client.post("/api/runs/save", json=run_body(), headers={"Origin": "http://evil.example"})
    assert response.status == 403
