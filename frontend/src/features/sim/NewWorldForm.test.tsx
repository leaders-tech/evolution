/*
This file tests the "New world" settings form.
Edit this file when NewWorldForm.tsx or the settings list changes.
Copy a test pattern here when you add another settings form.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../../sim/settings";
import { NewWorldForm } from "./NewWorldForm";

describe("NewWorldForm", () => {
  it("starts a world with the changed and cleaned settings", async () => {
    const onStart = vi.fn();
    render(<NewWorldForm initial={DEFAULT_SETTINGS} onStart={onStart} />);
    const colonies = screen.getByLabelText(/^Colonies/);
    await userEvent.clear(colonies);
    await userEvent.type(colonies, "5");
    await userEvent.click(screen.getByLabelText(/Seasons/));
    await userEvent.click(screen.getByRole("button", { name: "Start new world" }));
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ colonyCount: 5, seasons: false }));
  });

  it("can pick a random seed", async () => {
    render(<NewWorldForm initial={DEFAULT_SETTINGS} onStart={vi.fn()} />);
    const seed = screen.getByLabelText(/^Seed/) as HTMLInputElement;
    await userEvent.click(screen.getByRole("button", { name: "Random seed" }));
    expect(Number(seed.value)).toBeGreaterThan(0);
  });
});
