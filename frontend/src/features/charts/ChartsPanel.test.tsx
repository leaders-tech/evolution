/*
This file tests the charts panel: which charts appear and that the menus switch genes.
Edit this file when ChartsPanel.tsx changes.
Copy a test pattern here when you add another chart to the panel.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeColonies, fakeStats } from "../sim/testData";
import { ChartsPanel } from "./ChartsPanel";

describe("ChartsPanel", () => {
  it("waits for stats", () => {
    render(<ChartsPanel stats={null} colonies={fakeColonies()} />);
    expect(screen.getByText(/Charts appear/)).toBeInTheDocument();
  });

  it("shows population, genes, babies, stock, relations, and species charts", () => {
    render(<ChartsPanel stats={fakeStats()} colonies={fakeColonies()} />);
    expect(screen.getByRole("img", { name: "Population by colony" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Average speed by colony" })).toBeInTheDocument();
    expect(screen.getByText("Does size help to have babies?")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Stored wood by colony" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Relations (-100 war ... 100 alliance)" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Living species and plants" })).toBeInTheDocument();
  });

  it("switches the gene and the stockpile", async () => {
    render(<ChartsPanel stats={fakeStats()} colonies={fakeColonies()} />);
    await userEvent.selectOptions(screen.getByLabelText("Gene over time"), "Diet");
    expect(screen.getByRole("img", { name: "Average diet by colony" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Stockpile"), "crystal");
    expect(screen.getByRole("img", { name: "Stored crystal by colony" })).toBeInTheDocument();
  });
});
