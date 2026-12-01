/*
This file tests the simulator page: controls send commands to the worker, tabs switch, and saved worlds load.
Edit this file when SimulatorPage.tsx changes.
Copy a test pattern here when you add another page that uses the simulation hook.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../app/auth";
import type { Simulation } from "../features/sim/useSimulation";
import { fakeColonies, fakeSelected, fakeStats } from "../features/sim/testData";
import type { User } from "../shared/types";

// The real hook starts a Web Worker and the canvas needs a real browser. Both are faked here.
const sim = vi.hoisted(() => ({ current: null as unknown as Simulation }));
vi.mock("../features/sim/useSimulation", () => ({ useSimulation: () => sim.current }));
vi.mock("../features/sim/WorldCanvas", () => ({ WorldCanvas: () => <div data-testid="world-canvas" /> }));

import { SimulatorPage } from "./SimulatorPage";

const user: User = { id: 2, username: "user", is_admin: false, created_at: "", updated_at: "" };

function makeSim(): Simulation {
  return {
    frameRef: { current: null },
    info: {
      type: "frame",
      tick: 1234,
      count: 120,
      foodCount: 10,
      colonies: fakeColonies(),
      relationScores: [0, 0, 0, 0],
      relationStatus: ["neutral", "neutral", "neutral", "neutral"],
      season: 0.8,
      selected: null,
      ticksPerSecond: 60,
      running: true,
    },
    stats: fakeStats(),
    events: [{ tick: 5, kind: "build", text: "Azure built Nest level 2." }],
    species: 7,
    error: "",
    send: vi.fn(),
    newWorld: vi.fn(),
    loadWorld: vi.fn(),
    requestSave: vi.fn(),
    ackFrame: vi.fn(),
  };
}

function renderPage(path = "/", currentUser: User | null = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={{ user: currentUser, loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn() }}>
        <SimulatorPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sim.current = makeSim();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SimulatorPage", () => {
  it("shows the world status and colonies", () => {
    renderPage();
    expect(screen.getByTestId("tick")).toHaveTextContent("1234");
    expect(screen.getByText(/species 7 · Summer/)).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Azure colony" })).toBeInTheDocument();
  });

  it("pause and speed buttons talk to the worker", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(sim.current.send).toHaveBeenCalledWith({ type: "run", running: false });
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Max" }));
    expect(sim.current.send).toHaveBeenCalledWith({ type: "speed", ticksPerFrame: 0 });
    expect(screen.getByRole("button", { name: "Max" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switches tabs", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: "Events" }));
    expect(screen.getByText("Azure built Nest level 2.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Charts" }));
    expect(screen.getByRole("img", { name: "Population by colony" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Creature" }));
    expect(screen.getByText(/Click a creature on the map/)).toBeInTheDocument();
  });

  it("opens the creature tab when a creature gets selected", () => {
    const { rerender } = renderPage();
    sim.current = { ...sim.current, info: { ...sim.current.info!, selected: fakeSelected() } };
    rerender(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: null, loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn() }}>
          <SimulatorPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Creature #77" })).toBeInTheDocument();
  });

  it("asks guests to log in before saving", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: "World" }));
    expect(screen.getByRole("link", { name: "create an account" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("button", { name: "Save world" })).not.toBeInTheDocument();
  });

  it("lets logged-in users save and start a new world", async () => {
    renderPage("/", user);
    await userEvent.click(screen.getByRole("tab", { name: "World" }));
    expect(screen.getByRole("button", { name: "Save world" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start new world" }));
    expect(sim.current.newWorld).toHaveBeenCalled();
  });

  it("loads a saved world from the address", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ ok: true, data: { run: { id: 3, name: "Old world", state: { tick: 9 }, snapshot: "AQID" } } }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderPage("/?run=3", user);
    expect(await screen.findByText('Loaded "Old world".')).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ id: 3 });
    const loaded = vi.mocked(sim.current.loadWorld).mock.calls[0][0];
    expect(loaded.state).toEqual({ tick: 9 });
    expect(new Uint8Array(loaded.binary)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("shows worker errors", () => {
    sim.current = { ...sim.current, error: "The simulation worker crashed." };
    renderPage();
    expect(screen.getByRole("alert")).toHaveTextContent("The simulation worker crashed.");
  });
});
