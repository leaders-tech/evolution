/*
This file tests the "How it works" guide page.
Edit this file when the guide's sections change, or when a list it shows from src/sim changes.
Copy a test pattern here when you add tests for another simple text page.
*/

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { INPUTS, OUTPUTS } from "../sim/brain";
import { BUILDINGS } from "../sim/colonies";
import { GENES } from "../sim/genome";
import { HowItWorksPage } from "./HowItWorksPage";

function renderPage() {
  render(
    <MemoryRouter>
      <HowItWorksPage />
    </MemoryRouter>,
  );
}

describe("HowItWorksPage", () => {
  it("has every main section with a contents link", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    for (const title of ["The big idea", "Energy: the money of life", "The brain", "Colonies and buildings", "Trade, alliances, and war"]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: title })).toHaveAttribute("href", expect.stringMatching(/^#/));
    }
    expect(screen.getByRole("link", { name: "Back to the simulator" })).toHaveAttribute("href", "/");
  });

  it("lists every gene and building straight from the simulation", () => {
    renderPage();
    for (const gene of GENES) {
      expect(screen.getByRole("cell", { name: gene.label })).toBeInTheDocument();
    }
    for (const building of BUILDINGS) {
      expect(screen.getByRole("cell", { name: building.label })).toBeInTheDocument();
    }
    // Nest level 1 costs 8 wood and 3 stone; level 3 also needs crystal.
    expect(screen.getAllByText("1: 8 wood, 3 stone").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3: .*2 crystal/).length).toBe(BUILDINGS.length);
  });

  it("names the brain senses and actions", () => {
    renderPage();
    expect(screen.getByText(INPUTS.join(", ") + ".")).toBeInTheDocument();
    expect(screen.getByText(OUTPUTS.join(", ") + ".", { exact: false })).toBeInTheDocument();
  });
});
