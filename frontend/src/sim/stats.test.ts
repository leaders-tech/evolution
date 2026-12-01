/*
This file tests the chart numbers collected by the stats recorder.
Edit this file when stats.ts changes.
Copy a test pattern here when you add another chart number.
*/

import { describe, expect, it } from "vitest";
import { GENE_COUNT } from "./genome";
import { DEFAULT_SETTINGS } from "./settings";
import { DEATH_FIELDS, StatsRecorder } from "./stats";
import { World } from "./world";

describe("StatsRecorder", () => {
  it("samples population and average genes per colony", () => {
    const world = World.create({ ...DEFAULT_SETTINGS, colonyCount: 2, startPerColony: 10, maxPopulation: 200 });
    const sample = world.stats.samples[0];
    expect(sample.pop).toEqual([10, 10]);
    expect(sample.traits[0]).toHaveLength(GENE_COUNT);
    expect(sample.relations).toHaveLength(1);
    expect(sample.stock[0]).toHaveLength(4);
  });

  it("halves old samples when there are too many", () => {
    const world = World.create({ ...DEFAULT_SETTINGS, colonyCount: 2, startPerColony: 5, maxPopulation: 200 });
    const stats = new StatsRecorder(2);
    for (let i = 0; i < 601; i++) {
      stats.sample(world);
    }
    expect(stats.samples.length).toBe(301);
    expect(stats.interval).toBe(100);
  });

  it("round-trips through plain data", () => {
    const world = World.create({ ...DEFAULT_SETTINGS, colonyCount: 2, startPerColony: 5, maxPopulation: 200 });
    world.stats.recordDeath(world, 0);
    const data = JSON.parse(JSON.stringify(world.stats.toData()));
    expect(data.deaths).toHaveLength(DEATH_FIELDS);
    const copy = new StatsRecorder(2);
    copy.load(data);
    expect(copy.deathCount).toBe(1);
    expect(copy.samples).toEqual(world.stats.samples);
  });

  it("uses null for a colony without members", () => {
    const world = World.create({ ...DEFAULT_SETTINGS, colonyCount: 2, startPerColony: 5, maxPopulation: 200 });
    for (let i = 0; i < world.count; i++) {
      world.colony[i] = 0;
    }
    world.stats.sample(world);
    expect(world.stats.samples[1].traits[1][0]).toBeNull();
  });
});
