/*
This file tests the creature inspector card and its live brain picture.
Edit this file when Inspector.tsx or BrainView.tsx changes.
Copy a test pattern here when you add another detail card.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Inspector } from "./Inspector";
import { fakeColonies, fakeSelected } from "./testData";

describe("Inspector", () => {
  it("asks to click a creature when nothing is selected", () => {
    render(<Inspector selected={null} colonies={fakeColonies()} onClose={vi.fn()} />);
    expect(screen.getByText(/Click a creature on the map/)).toBeInTheDocument();
  });

  it("shows numbers, genes, cargo, and the brain", () => {
    render(<Inspector selected={fakeSelected()} colonies={fakeColonies()} onClose={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Creature #77" })).toBeInTheDocument();
    expect(screen.getByText(/Azure colony · species 3 · generation 12/)).toBeInTheDocument();
    expect(screen.getByText("Carrying: 2 stone")).toBeInTheDocument();
    expect(screen.getByText("Vision range")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Brain of the selected creature" })).toBeInTheDocument();
    expect(screen.getByText("Reproduce")).toBeInTheDocument();
  });

  it("closes", async () => {
    const onClose = vi.fn();
    render(<Inspector selected={fakeSelected()} colonies={fakeColonies()} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
