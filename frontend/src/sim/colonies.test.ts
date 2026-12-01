/*
This file tests colony rules: building costs, building, trading, and how war and alliances start and end.
Edit this file when colonies.ts changes.
Copy a test pattern here when you add another building or diplomacy rule.
*/

import { describe, expect, it } from "vitest";
import { Diplomacy, buildingCost, createColony, diplomacyRound, needs, planAndBuild, surplus, trade, type SimEvent } from "./colonies";

function twoColonies() {
  const a = createColony(0, 100, 100);
  const b = createColony(1, 900, 900);
  return { a, b, diplomacy: new Diplomacy(2), events: [] as SimEvent[] };
}

describe("buildings", () => {
  it("costs grow with level and need crystal from level 3", () => {
    expect(buildingCost(0, 0)).toEqual([8, 3, 0]);
    expect(buildingCost(0, 1)[0]).toBeGreaterThan(buildingCost(0, 0)[0]);
    expect(buildingCost(2, 1)[2]).toBe(0);
    expect(buildingCost(2, 2)[2]).toBeGreaterThan(0);
  });

  it("builds when the colony can pay, and spends the stock", () => {
    const { a, diplomacy, events } = twoColonies();
    a.stock = [100, 100, 0];
    a.population = 10;
    planAndBuild([a], diplomacy, 200, events);
    expect(a.levels[0] + a.levels[1] + a.levels[2]).toBe(2);
    expect(a.stock[0]).toBeLessThan(100);
    expect(events[0].kind).toBe("build");
  });

  it("does not build without resources but remembers the target", () => {
    const { a, diplomacy, events } = twoColonies();
    a.stock = [0, 0, 0];
    planAndBuild([a], diplomacy, 200, events);
    expect(events).toEqual([]);
    expect(needs(a).some((n) => n > 0)).toBe(true);
  });

  it("prefers walls during a war", () => {
    const { a, b, diplomacy, events } = twoColonies();
    a.population = 100;
    a.levels = [2, 2, 0];
    diplomacy.setStatus(0, 1, "war");
    planAndBuild([a, b], diplomacy, 200, events);
    expect(a.target).toBe(2);
  });
});

describe("trade and diplomacy", () => {
  it("trades a spare resource for one the other colony has", () => {
    const { a, b, diplomacy, events } = twoColonies();
    a.target = 0;
    b.target = 0;
    a.stock = [40, 0, 0];
    b.stock = [0, 40, 0];
    expect(surplus(a)[0]).toBeGreaterThan(0);
    expect(trade(a, b, diplomacy, 300, events)).toBe(true);
    expect(b.stock[0]).toBeGreaterThan(0);
    expect(a.stock[1]).toBeGreaterThan(0);
    expect(diplomacy.score[1]).toBeGreaterThan(0);
    expect(events[0].kind).toBe("trade");
  });

  it("does not trade when nobody has anything spare", () => {
    const { a, b, diplomacy, events } = twoColonies();
    a.stock = [0, 0, 0];
    b.stock = [0, 0, 0];
    expect(trade(a, b, diplomacy, 300, events)).toBe(false);
  });

  it("fighting leads to war, quiet time leads to peace", () => {
    const { a, b, diplomacy, events } = twoColonies();
    for (let round = 0; round < 10 && diplomacy.get(0, 1) !== "war"; round++) {
      diplomacy.damage[1] += 500;
      diplomacyRound([a, b], diplomacy, round * 300, events);
    }
    expect(diplomacy.get(0, 1)).toBe("war");
    expect(events.some((e) => e.kind === "war")).toBe(true);
    for (let round = 0; round < 80 && diplomacy.get(0, 1) === "war"; round++) {
      diplomacyRound([a, b], diplomacy, 3000 + round * 300, events);
    }
    expect(diplomacy.get(0, 1)).toBe("neutral");
    expect(events.some((e) => e.kind === "peace")).toBe(true);
  });

  it("many good trades lead to an alliance", () => {
    const { a, b, diplomacy, events } = twoColonies();
    for (let round = 0; round < 30 && diplomacy.get(0, 1) !== "alliance"; round++) {
      a.stock = [60, 0, 0];
      b.stock = [0, 60, 0];
      diplomacyRound([a, b], diplomacy, round * 300, events);
    }
    expect(diplomacy.get(1, 0)).toBe("alliance");
    expect(events.some((e) => e.kind === "alliance")).toBe(true);
  });

  it("keeps relation scores between -100 and 100 and the same both ways", () => {
    const diplomacy = new Diplomacy(3);
    diplomacy.change(0, 2, -500);
    expect(diplomacy.score[2]).toBe(-100);
    expect(diplomacy.score[6]).toBe(-100);
  });
});
