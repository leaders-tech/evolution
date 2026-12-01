/*
This file tests the colony cards and the relations table.
Edit this file when ColonyPanel.tsx changes.
Copy a test pattern here when you add another panel that shows simulation data.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ColonyPanel } from "./ColonyPanel";
import { fakeColonies } from "./testData";

describe("ColonyPanel", () => {
  it("shows members, stock, buildings, and the next target", () => {
    render(<ColonyPanel colonies={fakeColonies()} scores={[0, -50, -50, 0]} status={["neutral", "war", "war", "neutral"]} />);
    const azure = screen.getByRole("article", { name: "Azure colony" });
    expect(within(azure).getByText("120 members")).toBeInTheDocument();
    expect(within(azure).getByText("wood 12")).toBeInTheDocument();
    expect(within(azure).getByText("Saving up for: Walls")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Rose colony" })).getByText("died out")).toBeInTheDocument();
  });

  it("shows relation status and score in the table", () => {
    render(<ColonyPanel colonies={fakeColonies()} scores={[0, 42, 42, 0]} status={["neutral", "alliance", "alliance", "neutral"]} />);
    expect(screen.getAllByText("alliance 42")).toHaveLength(2);
  });
});
