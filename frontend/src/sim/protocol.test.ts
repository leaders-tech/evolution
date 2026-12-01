/*
This file tests how the worker packs a frame and the selected creature for the page.
Edit this file when protocol.ts changes.
Copy a test pattern here when you add another message type.
*/

import { describe, expect, it } from "vitest";
import { BRAIN_SIZE, N_IN } from "./brain";
import { GENE_COUNT } from "./genome";
import { FOOD_STRIDE, FRAME_STRIDE, buildFrame } from "./protocol";
import { DEFAULT_SETTINGS } from "./settings";
import { World } from "./world";

describe("buildFrame", () => {
  it("packs creatures, food, colonies, and relations", () => {
    const world = World.create({ ...DEFAULT_SETTINGS, colonyCount: 2, startPerColony: 10, maxPopulation: 200 });
    const frame = buildFrame(world, 60, true);
    expect(frame.count).toBe(20);
    expect(frame.creatures.length).toBe(20 * FRAME_STRIDE);
    expect(frame.food.length).toBe(world.foodCount * FOOD_STRIDE);
    expect(frame.creatures[0]).toBe(world.x[0]);
    expect(frame.creatures[7]).toBe(world.id[0]);
    expect(frame.colonies.map((c) => c.name)).toEqual(["Azure", "Rose"]);
    expect(frame.relationStatus).toHaveLength(4);
    expect(frame.selected).toBeNull();
  });

  it("includes the selected creature with genes and brain", () => {
    const world = World.create({ ...DEFAULT_SETTINGS, colonyCount: 2, startPerColony: 10, maxPopulation: 200 });
    world.selectedId = world.id[4];
    world.step();
    const frame = buildFrame(world, 60, true);
    expect(frame.selected?.id).toBe(world.selectedId);
    expect(frame.selected?.genes).toHaveLength(GENE_COUNT);
    expect(frame.selected?.inputs).toHaveLength(N_IN);
    expect(frame.selected?.brain).toHaveLength(BRAIN_SIZE);
  });
});
