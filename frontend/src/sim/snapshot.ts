/*
This file turns a whole World into plain data (for saving on the server) and back into a World.
Edit this file when you add a new creature field or world field that must survive save and load.
Do not copy this file. Add the new field to `CREATURE_FIELDS` or to `SavedState` here.
*/

import { BRAIN_SIZE } from "./brain";
import { Diplomacy, type Colony, type Relation, type SimEvent } from "./colonies";
import { GENE_COUNT } from "./genome";
import { cleanSettings, type SimSettings } from "./settings";
import type { StatsData } from "./stats";
import { MAX_FOOD, World, type FertileZone, type ResourceNode, type Species } from "./world";

export const SNAPSHOT_VERSION = 1;
// Numbers stored per creature, then its genes.
const CREATURE_FIELDS = 15;
export const CREATURE_STRIDE = CREATURE_FIELDS + GENE_COUNT;
// Brain weights are stored as 16-bit integers to make saves half as big. 6 / 32767 is the smallest step.
const BRAIN_SCALE = 32767 / 6;

/** Everything except the big number arrays. It is plain JSON. */
export type SavedState = {
  version: number;
  settings: SimSettings;
  tick: number;
  nextId: number;
  nextSpecies: number;
  rngState: number;
  count: number;
  foodCount: number;
  colonies: Colony[];
  relationScores: number[];
  relationStatus: Relation[];
  species: Species[];
  nodes: ResourceNode[];
  zones: FertileZone[];
  events: SimEvent[];
  stats: StatsData;
};

export type SavedWorld = { state: SavedState; binary: ArrayBuffer };

export function saveWorld(world: World): SavedWorld {
  const n = world.count;
  const creatures = new Float32Array(n * CREATURE_STRIDE);
  for (let i = 0; i < n; i++) {
    const at = i * CREATURE_STRIDE;
    creatures[at] = world.x[i];
    creatures[at + 1] = world.y[i];
    creatures[at + 2] = world.angle[i];
    creatures[at + 3] = world.energy[i];
    creatures[at + 4] = world.health[i];
    creatures[at + 5] = world.age[i];
    creatures[at + 6] = world.colony[i];
    creatures[at + 7] = world.id[i];
    creatures[at + 8] = world.species[i];
    creatures[at + 9] = world.children[i];
    creatures[at + 10] = world.generation[i];
    creatures[at + 11] = world.carryType[i];
    creatures[at + 12] = world.carryCount[i];
    creatures[at + 13] = world.pickCooldown[i];
    creatures[at + 14] = world.reproCooldown[i];
    creatures.set(world.genes.subarray(i * GENE_COUNT, (i + 1) * GENE_COUNT), at + CREATURE_FIELDS);
  }
  const brains = new Int16Array(n * BRAIN_SIZE);
  for (let k = 0; k < n * BRAIN_SIZE; k++) {
    brains[k] = Math.round(world.brains[k] * BRAIN_SCALE);
  }
  const food = new Float32Array(world.foodCount * 4);
  for (let f = 0; f < world.foodCount; f++) {
    food[f * 4] = world.fx[f];
    food[f * 4 + 1] = world.fy[f];
    food[f * 4 + 2] = world.fe[f];
    food[f * 4 + 3] = world.ftype[f];
  }
  // One binary block: creatures, then brains, then food. The sizes come from count and foodCount.
  const binary = new Uint8Array(creatures.byteLength + brains.byteLength + food.byteLength);
  binary.set(new Uint8Array(creatures.buffer), 0);
  binary.set(new Uint8Array(brains.buffer), creatures.byteLength);
  binary.set(new Uint8Array(food.buffer), creatures.byteLength + brains.byteLength);

  const state: SavedState = {
    version: SNAPSHOT_VERSION,
    settings: world.settings,
    tick: world.tick,
    nextId: world.nextId,
    nextSpecies: world.nextSpecies,
    rngState: world.rng.state,
    count: n,
    foodCount: world.foodCount,
    colonies: structuredClone(world.colonies),
    relationScores: Array.from(world.diplomacy.score),
    relationStatus: [...world.diplomacy.status],
    species: [...world.speciesMap.values()].map((sp) => ({ ...sp, founder: [...sp.founder] })),
    nodes: world.nodes.map((node) => ({ ...node })),
    zones: world.zones.map((zone) => ({ ...zone })),
    events: world.events.slice(-40),
    stats: world.stats.toData(),
  };
  return { state, binary: binary.buffer };
}

export function loadWorld(saved: SavedWorld): World {
  const { state } = saved;
  if (state.version !== SNAPSHOT_VERSION) {
    throw new Error("This save was made by another version of the simulator.");
  }
  const settings = cleanSettings(state.settings);
  const world = new World(settings);
  const n = Math.min(state.count, world.capacity);
  const creatureBytes = state.count * CREATURE_STRIDE * 4;
  const brainBytes = state.count * BRAIN_SIZE * 2;
  const foodCount = Math.min(state.foodCount, MAX_FOOD);
  if (saved.binary.byteLength < creatureBytes + brainBytes + state.foodCount * 16) {
    throw new Error("The saved world is damaged (too short).");
  }
  const creatures = new Float32Array(saved.binary, 0, state.count * CREATURE_STRIDE);
  const brains = new Int16Array(saved.binary.slice(creatureBytes, creatureBytes + brainBytes));
  const food = new Float32Array(saved.binary.slice(creatureBytes + brainBytes, creatureBytes + brainBytes + state.foodCount * 16));

  world.tick = state.tick;
  world.nextId = state.nextId;
  world.nextSpecies = state.nextSpecies;
  world.rng.state = state.rngState;
  world.colonies = structuredClone(state.colonies);
  world.diplomacy = new Diplomacy(settings.colonyCount);
  world.diplomacy.score.set(state.relationScores.slice(0, world.diplomacy.score.length));
  state.relationStatus.slice(0, world.diplomacy.status.length).forEach((status, index) => {
    world.diplomacy.status[index] = status;
  });
  world.speciesMap = new Map(state.species.map((sp) => [sp.id, { ...sp, founder: [...sp.founder] }]));
  world.nodes = state.nodes.map((node) => ({ ...node }));
  world.zones = state.zones.map((zone) => ({ ...zone }));
  world.events = [...state.events];
  world.stats.load(state.stats);

  for (let i = 0; i < n; i++) {
    const at = i * CREATURE_STRIDE;
    world.genes.set(creatures.subarray(at + CREATURE_FIELDS, at + CREATURE_STRIDE), i * GENE_COUNT);
    for (let w = 0; w < BRAIN_SIZE; w++) {
      world.brains[i * BRAIN_SIZE + w] = brains[i * BRAIN_SIZE + w] / BRAIN_SCALE;
    }
    world.computeDerived(i);
    world.x[i] = creatures[at];
    world.y[i] = creatures[at + 1];
    world.angle[i] = creatures[at + 2];
    world.energy[i] = creatures[at + 3];
    world.health[i] = creatures[at + 4];
    world.age[i] = creatures[at + 5];
    world.colony[i] = creatures[at + 6];
    world.id[i] = creatures[at + 7];
    world.species[i] = creatures[at + 8];
    world.children[i] = creatures[at + 9];
    world.generation[i] = creatures[at + 10];
    world.carryType[i] = creatures[at + 11];
    world.carryCount[i] = creatures[at + 12];
    world.pickCooldown[i] = creatures[at + 13];
    world.reproCooldown[i] = creatures[at + 14];
  }
  world.count = n;
  for (let f = 0; f < foodCount; f++) {
    world.fx[f] = food[f * 4];
    world.fy[f] = food[f * 4 + 1];
    world.fe[f] = food[f * 4 + 2];
    world.ftype[f] = food[f * 4 + 3];
  }
  world.foodCount = foodCount;
  return world;
}

/** Turns binary data into base64 text so it can travel inside JSON. */
export function bytesToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let text = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    text += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(text);
}

export function base64ToBytes(text: string): ArrayBuffer {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes.buffer;
}
