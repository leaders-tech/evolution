/*
This file tests the whole world: start, determinism, life and death, colonies, and save/load.
Edit this file when world.ts or snapshot.ts changes.
Copy a test pattern here when you add another world rule.
*/

import { describe, expect, it } from "vitest";
import { BRAIN_SIZE } from "./brain";
import { G, GENE_COUNT } from "./genome";
import { DEFAULT_SETTINGS, type SimSettings } from "./settings";
import { base64ToBytes, bytesToBase64, loadWorld, saveWorld } from "./snapshot";
import { FOOD_MEAT, World, WORLD_H, WORLD_W } from "./world";

const SMALL: SimSettings = { ...DEFAULT_SETTINGS, colonyCount: 3, startPerColony: 25, maxPopulation: 400 };

function run(world: World, ticks: number) {
  for (let t = 0; t < ticks; t++) {
    world.step();
  }
}

function fingerprint(world: World): string {
  let sum = 0;
  for (let i = 0; i < world.count; i++) {
    sum += world.x[i] * 3 + world.y[i] * 7 + world.energy[i];
  }
  return `${world.tick}:${world.count}:${world.foodCount}:${sum.toFixed(3)}`;
}

// Long simulations: allow more time when the whole suite runs in parallel.
describe("World", { timeout: 30_000 }, () => {
  it("starts with colonies at their bases", () => {
    const world = World.create(SMALL);
    expect(world.colonies).toHaveLength(3);
    expect(world.count).toBe(75);
    for (const colony of world.colonies) {
      expect(colony.population).toBe(25);
    }
    for (let i = 0; i < world.count; i++) {
      const base = world.colonies[world.colony[i]];
      expect(Math.hypot(world.x[i] - base.baseX, world.y[i] - base.baseY)).toBeLessThan(250);
    }
    expect(world.nodes.some((n) => n.type === 2)).toBe(true);
    expect(world.foodCount).toBeGreaterThan(500);
  });

  it("thinks every other tick and keeps its last move in between", () => {
    const world = World.create(SMALL);
    run(world, 5);
    // Pick a creature that will NOT think on the next tick: (index + tick) is odd.
    const nextTick = world.tick + 1;
    const i = nextTick % 2 === 0 ? 1 : 0;
    const id = world.id[i];
    world.x[i] = WORLD_W / 2;
    world.y[i] = WORLD_H / 2;
    world.angle[i] = 0;
    world.lastMove[i] = 0.37;
    world.lastTurn[i] = 0;
    const speed = world.rSpeed[i];
    world.step();
    const j = world.indexOfId(id);
    expect(j).toBeGreaterThanOrEqual(0);
    // It went straight ahead with the same move as before, without asking the brain.
    expect(world.x[j]).toBeCloseTo(WORLD_W / 2 + 0.37 * speed, 3);
    expect(world.y[j]).toBeCloseTo(WORLD_H / 2, 3);
    expect(world.lastMove[j]).toBeCloseTo(0.37, 5);
    // On the next tick it thinks again, and the brain picks a new move.
    world.step();
    const k = world.indexOfId(id);
    expect(k).toBeGreaterThanOrEqual(0);
    expect(world.lastMove[k]).not.toBeCloseTo(0.37, 5);
  });

  it("is deterministic: same seed, same world", () => {
    const a = World.create(SMALL);
    const b = World.create(SMALL);
    run(a, 300);
    run(b, 300);
    expect(fingerprint(a)).toBe(fingerprint(b));
    const c = World.create({ ...SMALL, seed: 999 });
    run(c, 300);
    expect(fingerprint(c)).not.toBe(fingerprint(a));
  });

  it("creatures move, eat, have babies, and die", () => {
    const world = World.create(SMALL);
    const startX = world.x[0];
    run(world, 1500);
    expect(world.x[0]).not.toBe(startX);
    const born = world.colonies.reduce((sum, c) => sum + c.born, 0);
    const died = world.colonies.reduce((sum, c) => sum + c.died, 0);
    expect(born).toBeGreaterThan(20);
    expect(died).toBeGreaterThan(0);
    expect(world.stats.deathCount).toBeGreaterThan(0);
    expect(world.count).toBeLessThanOrEqual(SMALL.maxPopulation);
    // Colony counters always match the real creatures.
    const counted = world.colonies.map(() => 0);
    for (let i = 0; i < world.count; i++) {
      counted[world.colony[i]]++;
    }
    expect(counted).toEqual(world.colonies.map((c) => c.population));
  });

  it("keeps everyone inside the map", () => {
    const world = World.create(SMALL);
    run(world, 600);
    for (let i = 0; i < world.count; i++) {
      expect(world.x[i]).toBeGreaterThanOrEqual(0);
      expect(world.x[i]).toBeLessThanOrEqual(WORLD_W);
      expect(world.y[i]).toBeGreaterThanOrEqual(0);
      expect(world.y[i]).toBeLessThanOrEqual(WORLD_H);
    }
  });

  it("workers bring resources home and colonies build", () => {
    const world = World.create({ ...SMALL, resourceAmount: 3 });
    run(world, 3000);
    const gathered = world.colonies.reduce((sum, c) => sum + c.stock[0] + c.stock[1] + c.stock[2] + c.levels[1] + c.levels[2] + c.levels[0], 0);
    expect(gathered).toBeGreaterThan(world.colonies.length * 2);
    expect(world.events.some((e) => e.kind === "build")).toBe(true);
  });

  it("allies never hurt each other", () => {
    const world = World.create({ ...SMALL, colonyCount: 2, startPerColony: 40 });
    world.diplomacy.setStatus(0, 1, "alliance");
    // Put everyone in one crowd and make them very aggressive.
    for (let i = 0; i < world.count; i++) {
      world.x[i] = 1600 + (i % 10) * 3;
      world.y[i] = 1000 + Math.floor(i / 10) * 3;
      world.genes[i * GENE_COUNT + G.aggression] = 1;
    }
    const before = world.count;
    world.step();
    world.step();
    expect(world.diplomacy.damage[1] + world.diplomacy.damage[2]).toBe(0);
    expect(world.count).toBeGreaterThanOrEqual(before - 2);
  });

  it("dead creatures leave meat", () => {
    const world = World.create(SMALL);
    world.health[0] = -50;
    const meatBefore = Array.from(world.ftype.subarray(0, world.foodCount)).filter((t) => t === FOOD_MEAT).length;
    world.step();
    const meatAfter = Array.from(world.ftype.subarray(0, world.foodCount)).filter((t) => t === FOOD_MEAT).length;
    expect(meatAfter).toBeGreaterThan(meatBefore);
  });

  it("a baby that dies at once gives back less energy than it had", () => {
    // Otherwise colonies could "farm" energy from dying babies and the population would explode.
    const world = World.create(SMALL);
    world.age[0] = 0;
    world.energy[0] = 10;
    world.health[0] = -50;
    const meatBefore = world.foodCount;
    world.step();
    let newMeat = 0;
    for (let f = meatBefore; f < world.foodCount; f++) {
      if (world.ftype[f] === FOOD_MEAT) {
        newMeat += world.fe[f];
      }
    }
    expect(newMeat).toBeGreaterThan(0);
    expect(newMeat).toBeLessThan(10);
  });

  it("picks the creature under the mouse", () => {
    const world = World.create(SMALL);
    expect(world.pick(world.x[5], world.y[5], 3)).toBe(world.id[5]);
    expect(world.pick(-1000, -1000, 10)).toBe(0);
  });

  it("records what the selected creature sees and thinks", () => {
    const world = World.create(SMALL);
    world.selectedId = world.id[3];
    world.step();
    expect(world.selInputs[0]).toBe(1);
    expect(Array.from(world.selOutputs).some((v) => v !== 0)).toBe(true);
  });
});

describe("save and load", { timeout: 30_000 }, () => {
  it("restores the world and keeps running the same way", () => {
    const world = World.create(SMALL);
    run(world, 400);
    const saved = saveWorld(world);
    const text = bytesToBase64(saved.binary);
    const json = JSON.parse(JSON.stringify(saved.state));
    const loaded = loadWorld({ state: json, binary: base64ToBytes(text) });

    expect(loaded.tick).toBe(world.tick);
    expect(loaded.count).toBe(world.count);
    expect(loaded.foodCount).toBe(world.foodCount);
    expect(Array.from(loaded.id.subarray(0, loaded.count))).toEqual(Array.from(world.id.subarray(0, world.count)));
    expect(loaded.genes.subarray(0, world.count * GENE_COUNT)).toEqual(world.genes.subarray(0, world.count * GENE_COUNT));
    for (let w = 0; w < world.count * BRAIN_SIZE; w += 37) {
      expect(Math.abs(loaded.brains[w] - world.brains[w])).toBeLessThan(0.001);
    }
    expect(loaded.colonies.map((c) => c.population)).toEqual(world.colonies.map((c) => c.population));
    expect(loaded.stats.samples.length).toBe(world.stats.samples.length);

    run(loaded, 200);
    expect(loaded.tick).toBe(world.tick + 200);
    expect(loaded.count).toBeGreaterThan(0);
  });

  it("refuses broken saves", () => {
    const world = World.create(SMALL);
    const saved = saveWorld(world);
    expect(() => loadWorld({ state: saved.state, binary: new ArrayBuffer(10) })).toThrow("damaged");
    expect(() => loadWorld({ state: { ...saved.state, version: 99 }, binary: saved.binary })).toThrow("another version");
  });
});
