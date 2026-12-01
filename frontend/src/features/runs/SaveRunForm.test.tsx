/*
This file tests the "Save world" form: it asks the worker for a snapshot and posts it to the server.
Edit this file when SaveRunForm.tsx changes.
Copy a test pattern here when you add another form that posts to the backend.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../../sim/settings";
import type { SavedWorld } from "../../sim/snapshot";
import { SaveRunForm } from "./SaveRunForm";

const saved = {
  state: { tick: 500, count: 42, settings: DEFAULT_SETTINGS },
  binary: new Uint8Array([1, 2, 3]).buffer,
} as unknown as SavedWorld;

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SaveRunForm", () => {
  it("saves the snapshot with a name", async () => {
    const fetchMock = mockFetch(200, { ok: true, data: { run: { id: 1, name: "Big war" } } });
    render(<SaveRunForm requestSave={() => Promise.resolve(saved)} tick={500} />);
    await userEvent.type(screen.getByLabelText("Name for this save"), "Big war");
    await userEvent.click(screen.getByRole("button", { name: "Save world" }));
    expect(await screen.findByRole("status")).toHaveTextContent('Saved "Big war"');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/runs/save");
    expect(body).toMatchObject({ name: "Big war", tick: 500, population: 42, colony_count: 4, snapshot: "AQID" });
  });

  it("uses a default name and shows server errors", async () => {
    const fetchMock = mockFetch(400, { ok: false, error: { code: "too_many_runs", message: "Delete an old one first." } });
    render(<SaveRunForm requestSave={() => Promise.resolve(saved)} tick={500} />);
    await userEvent.click(screen.getByRole("button", { name: "Save world" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Delete an old one first.");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).name).toBe("World at tick 500");
  });
});
