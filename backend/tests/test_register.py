"""Test the register endpoint: new accounts, bad input, taken names, and auto-login.

Edit this file when register rules (username or password limits) change.
Copy a test pattern here when you add another auth endpoint with input checks.
"""

from __future__ import annotations

import pytest

from backend.app_keys import DB
from backend.db.users import get_user_by_username


@pytest.mark.asyncio
async def test_register_creates_user_and_logs_in(client, auth_headers, app) -> None:
    response = await client.post("/api/auth/register", json={"username": "new_player", "password": "secret1"}, headers=auth_headers)
    assert response.status == 200
    user = (await response.json())["data"]["user"]
    assert user["username"] == "new_player"
    assert user["is_admin"] is False

    me = await client.post("/api/auth/me", json={})
    assert me.status == 200
    assert (await me.json())["data"]["user"]["username"] == "new_player"

    row = await get_user_by_username(app[DB], "new_player")
    assert row is not None
    assert row["password_hash"] != "secret1"


@pytest.mark.asyncio
async def test_registered_user_can_log_in_again(client, auth_headers) -> None:
    await client.post("/api/auth/register", json={"username": "again", "password": "secret1"}, headers=auth_headers)
    await client.post("/api/auth/logout", json={}, headers=auth_headers)
    response = await client.post("/api/auth/login", json={"username": "again", "password": "secret1"}, headers=auth_headers)
    assert response.status == 200


@pytest.mark.asyncio
async def test_register_rejects_taken_username(client, create_user, auth_headers) -> None:
    await create_user("taken", "whatever")
    response = await client.post("/api/auth/register", json={"username": "taken", "password": "secret1"}, headers=auth_headers)
    assert response.status == 409
    assert (await response.json())["error"]["code"] == "username_taken"


@pytest.mark.asyncio
@pytest.mark.parametrize("username", ["", "ab", "has space", "x" * 33, "bad!name", None, 123])
async def test_register_rejects_bad_username(client, auth_headers, username) -> None:
    response = await client.post("/api/auth/register", json={"username": username, "password": "secret1"}, headers=auth_headers)
    assert response.status == 400


@pytest.mark.asyncio
@pytest.mark.parametrize("password", ["", "12345", None, 123456, "x" * 201])
async def test_register_rejects_bad_password(client, auth_headers, password) -> None:
    response = await client.post("/api/auth/register", json={"username": "player", "password": password}, headers=auth_headers)
    assert response.status == 400


@pytest.mark.asyncio
async def test_register_requires_allowed_origin(client) -> None:
    response = await client.post("/api/auth/register", json={"username": "player", "password": "secret1"}, headers={"Origin": "http://evil.example"})
    assert response.status == 403
