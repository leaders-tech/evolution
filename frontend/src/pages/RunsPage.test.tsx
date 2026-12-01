/*
This file tests the saved worlds page: list, open link, delete, and errors.
Edit this file when RunsPage.tsx changes.
Copy a test pattern here when you add another list page that loads data from the backend.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunsPage } from "./RunsPage";

const run = { id: 5, name: "First try", tick: 900, population: 321, colony_count: 4, size_bytes: 2048, created_at: "2026-11-30T10:00:00+00:00" };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RunsPage", () => {
  it("lists saved worlds with an open link and deletes one", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, { ok: true, data: { runs: [run] } }))
      .mockResolvedValueOnce(json(200, { ok: true, data: { deleted: true, id: 5 } }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <MemoryRouter>
        <RunsPage />
      </MemoryRouter>,
    );
    const card = await screen.findByRole("article", { name: "First try" });
    expect(within(card).getByText(/Tick 900 · 321 creatures · 4 colonies · 2 KB/)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Open" })).toHaveAttribute("href", "/?run=5");
    await userEvent.click(within(card).getByRole("button", { name: "Delete" }));
    expect(screen.queryByRole("article", { name: "First try" })).not.toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ id: 5 });
  });

  it("explains an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { ok: true, data: { runs: [] } })));
    render(
      <MemoryRouter>
        <RunsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/No saved worlds yet/)).toBeInTheDocument();
  });

  it("shows a load error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(
      <MemoryRouter>
        <RunsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server");
  });
});
