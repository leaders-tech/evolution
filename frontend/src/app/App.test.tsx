/*
This file tests the main app router and route guards.
Edit this file when top-level routes or auth redirects change.
Copy a test pattern here when you add another route or route guard.
*/

import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";

// The simulator page starts a Web Worker and a canvas, which the test browser (jsdom) does not have.
vi.mock("../pages/SimulatorPage", () => ({
  SimulatorPage: () => <h2>Simulator</h2>,
}));

vi.mock("../pages/RunsPage", () => ({
  RunsPage: () => <h2>Saved worlds</h2>,
}));

vi.mock("../pages/AdminPage", () => ({
  AdminPage: () => <h2>Admin page</h2>,
}));

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "./App";
import { AuthContext } from "./auth";
import type { User } from "../shared/types";

const userValue: User = {
  id: 2,
  username: "user",
  is_admin: false,
  created_at: "2026-03-06T10:00:00+00:00",
  updated_at: "2026-03-06T10:00:00+00:00",
};

function renderApp(path: string, user: User | null, logout = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider
        value={{
          user,
          loading: false,
          login: vi.fn(),
          register: vi.fn(),
          logout,
        }}
      >
        <App />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("App routes", () => {
  it("shows the simulator on the home address for everyone", () => {
    renderApp("/", null);
    expect(screen.getByRole("heading", { name: "Simulator" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument();
  });

  it("redirects anonymous users from saved worlds to login", () => {
    renderApp("/runs", null);
    expect(screen.getByRole("heading", { name: "Login" })).toBeInTheDocument();
  });

  it("shows saved worlds to logged-in users", () => {
    renderApp("/runs", userValue);
    expect(screen.getByRole("heading", { name: "Saved worlds" })).toBeInTheDocument();
  });

  it("opens the create account page", () => {
    renderApp("/register", null);
    expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
  });

  it("redirects normal users away from admin page", () => {
    renderApp("/admin", userValue);
    expect(screen.getByRole("heading", { name: "Simulator" })).toBeInTheDocument();
  });

  it("shows the not found page for unknown addresses", () => {
    renderApp("/no-such-page", null);
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("shows a logout failure while keeping the current page", async () => {
    const logout = vi.fn().mockRejectedValueOnce(new Error("Could not reach the server."));
    renderApp("/runs", userValue, logout);
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server.");
    expect(screen.getByRole("heading", { name: "Saved worlds" })).toBeInTheDocument();
  });
});
