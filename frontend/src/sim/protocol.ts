/*
This file lists the messages between the page and the simulation worker, and packs one picture ("frame") of the world.
Edit this file when the page needs new data from the worker, or the worker needs a new command.
Do not copy this file. Add a new message type to `ToWorker` or `FromWorker` instead.
*/

import { BRAIN_SIZE } from "./brain";
import { BUILDINGS, baseRadius, type Relation, type SimEvent } from "./colonies";
import { GENE_COUNT, geneValue } from "./genome";
import type { SimSettings } from "./settings";
import type { SavedWorld } from "./snapshot";
import type { StatsData } from "./stats";
import { type World } from "./world";

// Numbers per creature in a frame: x, y, angle, size, hue, colony, flags, id, energy share, carry type.
export const FRAME_STRIDE = 10;
// Numbers per food item: x, y, type, energy.
export const FOOD_STRIDE = 4;
// Numbers per resource deposit: x, y, type, fill share.
export const NODE_STRIDE = 4;

export type ColonySummary = {
  id: number;
  name: string;
  hue: number;
  baseX: number;
  baseY: number;
  radius: number;
  population: number;
  born: number;
  died: number;
  extinct: boolean;
  stock: [number, number, number];
  food: number;
  levels: [number, number, number];
  target: string;
};

export type SelectedInfo = {
  id: number;
  colony: number;
  species: number;
  generation: number;
  age: number;
  energy: number;
  maxEnergy: number;
  health: number;
  maxHealth: number;
  children: number;
  carryType: number;
  carryCount: number;
  x: number;
  y: number;
  angle: number;
  vision: number;
  fov: number;
  genes: number[];
  inputs: number[];
  hidden: number[];
  outputs: number[];
  brain: Float32Array;
};

export type Frame = {
  type: "frame";
  tick: number;
  count: number;
  creatures: Float32Array;
  foodCount: number;
  food: Float32Array;
  nodes: Float32Array;
  colonies: ColonySummary[];
  relationScores: number[];
  relationStatus: Relation[];
  season: number;
  selected: SelectedInfo | null;
  ticksPerSecond: number;
  running: boolean;
};

export type ToWorker =
  | { type: "new"; settings: SimSettings }
  | { type: "load"; saved: SavedWorld }
  | { type: "run"; running: boolean }
  | { type: "speed"; ticksPerFrame: number }
  | { type: "select"; id: number }
  | { type: "pick"; x: number; y: number; radius: number }
  | { type: "save" }
  | { type: "ack" };

export type FromWorker =
  Frame | { type: "stats"; stats: StatsData; events: SimEvent[]; species: number } | { type: "saved"; saved: SavedWorld } | { type: "error"; message: string };

export function summarizeColonies(world: World): ColonySummary[] {
  return world.colonies.map((c) => ({
    id: c.id,
    name: c.name,
    hue: c.hue,
    baseX: c.baseX,
    baseY: c.baseY,
    radius: baseRadius(c),
    population: c.population,
    born: c.born,
    died: c.died,
    extinct: c.extinct,
    stock: [c.stock[0], c.stock[1], c.stock[2]],
    food: c.food,
    levels: [c.levels[0], c.levels[1], c.levels[2]],
    target: BUILDINGS[c.target].label,
  }));
}

export function selectedInfo(world: World): SelectedInfo | null {
  if (!world.selectedId) {
    return null;
  }
  const i = world.indexOfId(world.selectedId);
  if (i < 0) {
    return null;
  }
  const genes: number[] = [];
  for (let g = 0; g < GENE_COUNT; g++) {
    genes.push(geneValue(g, world.genes[i * GENE_COUNT + g]));
  }
  return {
    id: world.id[i],
    colony: world.colony[i],
    species: world.species[i],
    generation: world.generation[i],
    age: world.age[i],
    energy: world.energy[i],
    maxEnergy: world.rMaxEnergy[i],
    health: world.health[i],
    maxHealth: world.rMaxHealth[i],
    children: world.children[i],
    carryType: world.carryType[i],
    carryCount: world.carryCount[i],
    x: world.x[i],
    y: world.y[i],
    angle: world.angle[i],
    vision: world.rVision[i],
    fov: Math.acos(world.rCosHalfFov[i]) * 2,
    genes,
    inputs: Array.from(world.selInputs),
    hidden: Array.from(world.selHidden),
    outputs: Array.from(world.selOutputs),
    brain: world.brains.slice(i * BRAIN_SIZE, (i + 1) * BRAIN_SIZE),
  };
}

/** Packs what the page needs to draw one picture. The typed arrays are new, so they can be moved to the page for free. */
export function buildFrame(world: World, ticksPerSecond: number, running: boolean): Frame {
  const n = world.count;
  const creatures = new Float32Array(n * FRAME_STRIDE);
  for (let i = 0; i < n; i++) {
    const at = i * FRAME_STRIDE;
    const colony = world.colonies[world.colony[i]];
    creatures[at] = world.x[i];
    creatures[at + 1] = world.y[i];
    creatures[at + 2] = world.angle[i];
    creatures[at + 3] = world.rSize[i];
    creatures[at + 4] = colony.hue + geneValue(12, world.genes[i * GENE_COUNT + 12]);
    creatures[at + 5] = world.colony[i];
    creatures[at + 6] = world.flags[i];
    creatures[at + 7] = world.id[i];
    creatures[at + 8] = world.energy[i] / world.rMaxEnergy[i];
    creatures[at + 9] = world.carryType[i];
  }
  const food = new Float32Array(world.foodCount * FOOD_STRIDE);
  for (let f = 0; f < world.foodCount; f++) {
    const at = f * FOOD_STRIDE;
    food[at] = world.fx[f];
    food[at + 1] = world.fy[f];
    food[at + 2] = world.ftype[f];
    food[at + 3] = world.fe[f];
  }
  const nodes = new Float32Array(world.nodes.length * NODE_STRIDE);
  world.nodes.forEach((node, index) => {
    nodes[index * NODE_STRIDE] = node.x;
    nodes[index * NODE_STRIDE + 1] = node.y;
    nodes[index * NODE_STRIDE + 2] = node.type;
    nodes[index * NODE_STRIDE + 3] = node.amount / node.max;
  });
  return {
    type: "frame",
    tick: world.tick,
    count: n,
    creatures,
    foodCount: world.foodCount,
    food,
    nodes,
    colonies: summarizeColonies(world),
    relationScores: Array.from(world.diplomacy.score),
    relationStatus: [...world.diplomacy.status],
    season: world.seasonValue(),
    selected: selectedInfo(world),
    ticksPerSecond,
    running,
  };
}
