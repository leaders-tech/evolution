/*
This file is the whole simulated world: creatures, plants, meat, resource deposits, colonies, and one `step()` per tick.
Edit this file when you change how creatures sense, move, eat, fight, carry resources, have babies, or die.
Do not copy this file. Add small helpers in genome.ts, brain.ts, or colonies.ts when this file gets crowded.

Speed notes: every creature field lives in a typed array ("structure of arrays"), indexes 0..count-1.
Dead creatures are removed by moving the last creature into their slot, so no memory is created each tick.
*/

import { BRAIN_SIZE, IN, N_HID, N_IN, N_OUT, OUT, mutateBrain, think, writeStarterBrain } from "./brain";
import { Diplomacy, baseRadius, createColony, diplomacyRound, foodCapacity, needs, planAndBuild, type Colony, type SimEvent } from "./colonies";
import { G, GENE_COUNT, geneValue, genomeDistance, mutateGenome, randomColonyGenome } from "./genome";
import { SpatialGrid } from "./grid";
import { Rng } from "./rng";
import type { SimSettings } from "./settings";
import { StatsRecorder } from "./stats";

export const WORLD_W = 3200;
export const WORLD_H = 2000;
export const MAX_FOOD = 6000;
const CELL = 64;
const MATURITY = 250;
const REPRO_COOLDOWN = 120;
const NEST_INTERVAL = 150;
const BUILD_INTERVAL = 200;
const DIPLOMACY_INTERVAL = 300;
const SPECIES_SPLIT = 0.45;
const DEPOSIT_REWARD = 6;
// Speed: a creature checks at most this many things per search (plants, meat, friends, strangers).
// In a crowd it takes the nearest of what it saw, like a real animal. Without this, crowds cost "everyone x everyone".
const LOOK_LIMIT = 48;
// Even if nothing fits yet (for example, all behind its back), stop after this many checks.
const LOOK_HARD_LIMIT = 192;
// Speed: a creature looks around and thinks only every THINK_EVERY ticks. In between it keeps going the way it decided.
// On thinking ticks it eats and bites THINK_EVERY times as much, so the balance stays the same.
const THINK_EVERY = 2;

export const FOOD_PLANT = 0;
export const FOOD_MEAT = 1;

export const FLAG_CARRY = 1;
export const FLAG_ATTACK = 2;
export const FLAG_EAT = 4;
export const FLAG_BABY = 8;

export type ResourceNode = { x: number; y: number; type: number; amount: number; max: number; regen: number };
export type FertileZone = { x: number; y: number; r: number };
export type Species = { id: number; colony: number; parent: number; born: number; alive: number; peak: number; founder: number[] };

export class World {
  settings: SimSettings;
  rng: Rng;
  tick = 0;
  nextId = 1;
  nextSpecies = 1;
  capacity: number;
  count = 0;

  // Creature fields (structure of arrays).
  x: Float32Array;
  y: Float32Array;
  angle: Float32Array;
  energy: Float32Array;
  health: Float32Array;
  age: Float32Array;
  colony: Int32Array;
  id: Int32Array;
  species: Int32Array;
  children: Int32Array;
  generation: Int32Array;
  carryType: Int8Array;
  carryCount: Int8Array;
  pickCooldown: Int16Array;
  reproCooldown: Int16Array;
  flags: Uint8Array;
  genes: Float32Array;
  brains: Float32Array;
  // Real gene values, computed once at birth so the hot loop stays fast.
  rSize: Float32Array;
  rSpeed: Float32Array;
  rVision: Float32Array;
  rCosHalfFov: Float32Array;
  rEat: Float32Array;
  rLife: Float32Array;
  rCarry: Float32Array;
  rMaxEnergy: Float32Array;
  rMaxHealth: Float32Array;
  rIdleCost: Float32Array;

  // Food: plants and meat.
  foodCount = 0;
  fx = new Float32Array(MAX_FOOD);
  fy = new Float32Array(MAX_FOOD);
  fe = new Float32Array(MAX_FOOD);
  ftype = new Int32Array(MAX_FOOD);

  nodes: ResourceNode[] = [];
  zones: FertileZone[] = [];
  colonies: Colony[] = [];
  diplomacy: Diplomacy;
  speciesMap = new Map<number, Species>();
  events: SimEvent[] = [];
  stats: StatsRecorder;

  creatureGrid: SpatialGrid;
  foodGrid: SpatialGrid;

  // The creature the player clicked on. Its senses and thoughts are copied here every tick.
  selectedId = 0;
  selInputs = new Float32Array(N_IN);
  selHidden = new Float32Array(N_HID);
  selOutputs = new Float32Array(N_OUT);

  private ringCells = new Int32Array(512);
  /** Bit r is set when a colony needs resource r for its next building. */
  neededMask = new Int32Array(8);
  private inputs = new Float32Array(N_IN);
  // The last move and turn the brain chose, used on ticks when the creature does not think.
  lastMove: Float32Array;
  lastTurn: Float32Array;
  private hidden = new Float32Array(N_HID);
  private outputs = new Float32Array(N_OUT);
  deadFlags: Uint8Array;

  constructor(settings: SimSettings) {
    this.settings = settings;
    this.rng = new Rng(settings.seed);
    this.capacity = settings.maxPopulation + 64;
    const cap = this.capacity;
    this.x = new Float32Array(cap);
    this.lastMove = new Float32Array(cap);
    this.lastTurn = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.angle = new Float32Array(cap);
    this.energy = new Float32Array(cap);
    this.health = new Float32Array(cap);
    this.age = new Float32Array(cap);
    this.colony = new Int32Array(cap);
    this.id = new Int32Array(cap);
    this.species = new Int32Array(cap);
    this.children = new Int32Array(cap);
    this.generation = new Int32Array(cap);
    this.carryType = new Int8Array(cap);
    this.carryCount = new Int8Array(cap);
    this.pickCooldown = new Int16Array(cap);
    this.reproCooldown = new Int16Array(cap);
    this.flags = new Uint8Array(cap);
    this.deadFlags = new Uint8Array(cap);
    this.genes = new Float32Array(cap * GENE_COUNT);
    this.brains = new Float32Array(cap * BRAIN_SIZE);
    this.rSize = new Float32Array(cap);
    this.rSpeed = new Float32Array(cap);
    this.rVision = new Float32Array(cap);
    this.rCosHalfFov = new Float32Array(cap);
    this.rEat = new Float32Array(cap);
    this.rLife = new Float32Array(cap);
    this.rCarry = new Float32Array(cap);
    this.rMaxEnergy = new Float32Array(cap);
    this.rMaxHealth = new Float32Array(cap);
    this.rIdleCost = new Float32Array(cap);
    this.creatureGrid = new SpatialGrid(WORLD_W, WORLD_H, CELL, cap, settings.colonyCount);
    this.foodGrid = new SpatialGrid(WORLD_W, WORLD_H, CELL, MAX_FOOD, 2);
    this.diplomacy = new Diplomacy(settings.colonyCount);
    this.stats = new StatsRecorder(settings.colonyCount);
  }

  /** Builds a fresh world: map, deposits, colonies at their bases, and the first creatures. */
  static create(settings: SimSettings): World {
    const world = new World(settings);
    world.generateMap();
    world.spawnColonies();
    world.stats.sample(world);
    return world;
  }

  private generateMap(): void {
    const rng = this.rng;
    const k = this.settings.colonyCount;
    for (let c = 0; c < k; c++) {
      const a = (Math.PI * 2 * c) / k + Math.PI / 4;
      const bx = WORLD_W / 2 + Math.cos(a) * WORLD_W * 0.36;
      const by = WORLD_H / 2 + Math.sin(a) * WORLD_H * 0.36;
      this.colonies.push(createColony(c, bx, by));
      // A small fertile meadow next to every base keeps the start fair.
      this.zones.push({ x: bx + rng.range(-120, 120), y: by + rng.range(-120, 120), r: 140 });
    }
    for (let i = 0; i < 6; i++) {
      this.zones.push({ x: rng.range(200, WORLD_W - 200), y: rng.range(200, WORLD_H - 200), r: rng.range(150, 320) });
    }
    const amount = this.settings.resourceAmount;
    for (let i = 0; i < 26; i++) {
      const zone = this.zones[rng.int(this.zones.length)];
      this.addNode(zone.x + rng.gauss() * zone.r, zone.y + rng.gauss() * zone.r, 0, 40 * amount, 0.01 * amount);
    }
    for (let i = 0; i < 24; i++) {
      this.addNode(rng.range(80, WORLD_W - 80), rng.range(80, WORLD_H - 80), 1, 30 * amount, 0.006 * amount);
    }
    // Crystal only grows in the middle of the map, so every colony has to go there or trade for it.
    for (let i = 0; i < 6; i++) {
      this.addNode(WORLD_W / 2 + rng.gauss() * 220, WORLD_H / 2 + rng.gauss() * 140, 2, 14 * amount, 0.0025 * amount);
    }
    for (let i = 0; i < 900; i++) {
      this.spawnPlant();
    }
  }

  private addNode(x: number, y: number, type: number, max: number, regen: number): void {
    this.nodes.push({ x: clamp(x, 40, WORLD_W - 40), y: clamp(y, 40, WORLD_H - 40), type, amount: max, max, regen });
  }

  private spawnColonies(): void {
    for (const colony of this.colonies) {
      const genome = randomColonyGenome(this.rng, this.settings.colonyDiversity);
      const brainNoise = 0.15 + 0.25 * this.settings.colonyDiversity;
      const speciesId = this.newSpecies(colony.id, 0, genome);
      for (let i = 0; i < this.settings.startPerColony && this.count < this.settings.maxPopulation; i++) {
        const slot = this.count++;
        mutateGenome(genome, this.genes.subarray(slot * GENE_COUNT, (slot + 1) * GENE_COUNT), this.rng, 0.4);
        writeStarterBrain(this.brains, slot * BRAIN_SIZE, this.rng, brainNoise);
        this.initCreature(slot, colony.id, colony.baseX + this.rng.gauss() * 40, colony.baseY + this.rng.gauss() * 40, speciesId, 0);
        this.energy[slot] = this.rMaxEnergy[slot] * 0.6;
        this.age[slot] = this.rng.range(0, MATURITY);
        colony.population++;
      }
    }
  }

  private newSpecies(colony: number, parent: number, genome: ArrayLike<number>): number {
    const id = this.nextSpecies++;
    this.speciesMap.set(id, { id, colony, parent, born: this.tick, alive: 0, peak: 0, founder: Array.from(genome) });
    return id;
  }

  /** Sets up a new creature in a slot whose genes and brain are already written. */
  private initCreature(slot: number, colonyId: number, x: number, y: number, speciesId: number, generation: number): void {
    this.x[slot] = clamp(x, 5, WORLD_W - 5);
    this.y[slot] = clamp(y, 5, WORLD_H - 5);
    this.angle[slot] = this.rng.range(-Math.PI, Math.PI);
    this.lastMove[slot] = 0;
    this.lastTurn[slot] = 0;
    this.colony[slot] = colonyId;
    this.id[slot] = this.nextId++;
    this.species[slot] = speciesId;
    this.children[slot] = 0;
    this.generation[slot] = generation;
    this.carryType[slot] = -1;
    this.carryCount[slot] = 0;
    this.pickCooldown[slot] = 0;
    this.reproCooldown[slot] = REPRO_COOLDOWN;
    this.age[slot] = 0;
    this.computeDerived(slot);
    this.health[slot] = this.rMaxHealth[slot];
    const sp = this.speciesMap.get(speciesId);
    if (sp) {
      sp.alive++;
      sp.peak = Math.max(sp.peak, sp.alive);
    }
  }

  /** Turns the genes of a slot into real values and the energy cost per tick. Also used after loading a save. */
  computeDerived(slot: number): void {
    const g = slot * GENE_COUNT;
    const genes = this.genes;
    const size = geneValue(G.size, genes[g + G.size]);
    const armor = genes[g + G.armor];
    const vision = geneValue(G.vision, genes[g + G.vision]);
    const fov = geneValue(G.fov, genes[g + G.fov]);
    const eat = geneValue(G.eatRate, genes[g + G.eatRate]);
    const life = geneValue(G.lifespan, genes[g + G.lifespan]);
    const carry = Math.floor(geneValue(G.carry, genes[g + G.carry]));
    this.flags[slot] = 0;
    this.deadFlags[slot] = 0;
    this.rSize[slot] = size;
    this.rSpeed[slot] = geneValue(G.speed, genes[g + G.speed]) * (1 - 0.4 * armor);
    this.rVision[slot] = vision;
    this.rCosHalfFov[slot] = Math.cos(fov / 2);
    this.rEat[slot] = eat;
    this.rLife[slot] = life;
    this.rCarry[slot] = carry;
    this.rMaxEnergy[slot] = 40 + size * size * 1.5;
    this.rMaxHealth[slot] = 40 + size * 8;
    // Every useful gene costs energy every tick. These are the evolution trade-offs.
    this.rIdleCost[slot] =
      0.03 +
      size * size * 0.0012 +
      vision * fov * 0.00008 +
      eat * 0.008 +
      genes[g + G.aggression] * 0.025 +
      armor * 0.02 +
      (life / 7000) * 0.012 +
      (carry - 1) * 0.008;
  }

  private spawnPlant(): void {
    if (this.foodCount >= MAX_FOOD) {
      return;
    }
    let px: number;
    let py: number;
    if (this.rng.next() < 0.8) {
      const zone = this.zones[this.rng.int(this.zones.length)];
      px = zone.x + this.rng.gauss() * zone.r * 0.6;
      py = zone.y + this.rng.gauss() * zone.r * 0.6;
    } else {
      px = this.rng.range(0, WORLD_W);
      py = this.rng.range(0, WORLD_H);
    }
    const i = this.foodCount++;
    this.fx[i] = clamp(px, 2, WORLD_W - 2);
    this.fy[i] = clamp(py, 2, WORLD_H - 2);
    this.fe[i] = this.settings.plantEnergy;
    this.ftype[i] = FOOD_PLANT;
  }

  private dropMeat(x: number, y: number, energy: number): void {
    if (this.foodCount >= MAX_FOOD || energy < 2) {
      return;
    }
    const i = this.foodCount++;
    this.fx[i] = x;
    this.fy[i] = y;
    this.fe[i] = energy;
    this.ftype[i] = FOOD_MEAT;
  }

  seasonValue(): number {
    return this.settings.seasons ? Math.sin((this.tick / 4000) * Math.PI * 2) : 0;
  }

  /** Advances the world by one tick. */
  step(): void {
    this.tick++;
    const season = this.seasonValue();
    const plants = this.settings.plantGrowth * (1 + 0.6 * season);
    const whole = Math.floor(plants);
    for (let i = 0; i < whole; i++) {
      this.spawnPlant();
    }
    if (this.rng.next() < plants - whole) {
      this.spawnPlant();
    }

    for (const colony of this.colonies) {
      const need = needs(colony);
      this.neededMask[colony.id] = (need[0] > 0 ? 1 : 0) | (need[1] > 0 ? 2 : 0) | (need[2] > 0 ? 4 : 0);
    }
    const n = this.count;
    this.creatureGrid.rebuild(this.x, this.y, n, this.colony);
    this.foodGrid.rebuild(this.fx, this.fy, this.foodCount, this.ftype);
    for (let i = 0; i < n; i++) {
      if (this.deadFlags[i] === 0) {
        this.updateCreature(i, season);
      }
    }
    this.removeDead();
    this.updateFood();
    for (const node of this.nodes) {
      node.amount = Math.min(node.max, node.amount + node.regen);
    }
    if (this.tick % NEST_INTERVAL === 0) {
      this.nestSpawns();
    }
    if (this.tick % BUILD_INTERVAL === 0) {
      planAndBuild(this.colonies, this.diplomacy, this.tick, this.events);
    }
    if (this.tick % DIPLOMACY_INTERVAL === 0) {
      diplomacyRound(this.colonies, this.diplomacy, this.tick, this.events);
    }
    if (this.events.length > 80) {
      this.events.splice(0, this.events.length - 80);
    }
    if (this.tick % this.stats.interval === 0) {
      this.stats.sample(this);
    }
  }

  private updateCreature(i: number, season: number): void {
    const x = this.x[i];
    const y = this.y[i];
    const a = this.angle[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const vision = this.rVision[i];
    const vision2 = vision * vision;
    const cosHalf = this.rCosHalfFov[i];
    const myColony = this.colony[i];
    const k = this.settings.colonyCount;

    // Not a thinking tick for this creature: keep moving the same way, then do the body upkeep.
    if ((i + this.tick) % THINK_EVERY !== 0) {
      const restCost = this.moveBody(i, this.lastMove[i], this.lastTurn[i]);
      if (this.pickCooldown[i] > 0) {
        this.pickCooldown[i]--;
      }
      if (this.reproCooldown[i] > 0) {
        this.reproCooldown[i]--;
      }
      this.upkeep(i, restCost, this.flags[i] & (FLAG_EAT | FLAG_ATTACK));
      return;
    }

    // --- Senses: nearest plant and meat in sight. ---
    // We look at grid cells in rings around the creature and stop as soon as no closer thing can exist.
    const homeCx = Math.floor(x / CELL);
    const homeCy = Math.floor(y / CELL);
    const maxRing = Math.ceil(vision / CELL);
    const ringCells = this.ringCells;
    // The food grid has two layers: 0 = plants, 1 = meat. Each search stops on its own.
    const fg = this.foodGrid;
    let plant = -1;
    let plantD2 = vision2;
    let meat = -1;
    let meatD2 = vision2;
    for (let layer = 0; layer < 2; layer++) {
      let best = -1;
      let bestD2 = vision2;
      let looked = 0;
      search: for (let ring = 0; ring <= maxRing; ring++) {
        const near = (ring - 1) * CELL;
        if (near > 0 && near * near >= bestD2) {
          break;
        }
        const cells = fillRing(ringCells, ring, homeCx, homeCy, fg.cols, fg.rows);
        for (let r = 0; r < cells; r++) {
          const bucket = ringCells[r] * 2 + layer;
          for (let s = fg.cellStart[bucket]; s < fg.cellStart[bucket + 1]; s++) {
            const f = fg.items[s];
            if (this.fe[f] <= 0) {
              continue;
            }
            if (++looked > LOOK_LIMIT && (best >= 0 || looked > LOOK_HARD_LIMIT)) {
              break search;
            }
            const dx = this.fx[f] - x;
            const dy = this.fy[f] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= bestD2) {
              continue;
            }
            const d = Math.sqrt(d2);
            if (d > 12 && dx * ca + dy * sa < cosHalf * d) {
              continue;
            }
            best = f;
            bestD2 = d2;
          }
        }
      }
      if (layer === 0) {
        plant = best;
        plantD2 = bestD2;
      } else {
        meat = best;
        meatD2 = bestD2;
      }
    }

    // --- Senses: nearest friend (same colony) and nearest stranger (other colony) in sight. ---
    // The creature grid has one layer per colony, so each search only looks at the creatures it cares about.
    const cg = this.creatureGrid;
    let friend = -1;
    let friendD2 = vision2;
    let looked = 0;
    friendSearch: for (let ring = 0; ring <= maxRing; ring++) {
      const near = (ring - 1) * CELL;
      if (near > 0 && near * near >= friendD2) {
        break;
      }
      const cells = fillRing(ringCells, ring, homeCx, homeCy, cg.cols, cg.rows);
      for (let r = 0; r < cells; r++) {
        const bucket = ringCells[r] * k + myColony;
        for (let s = cg.cellStart[bucket]; s < cg.cellStart[bucket + 1]; s++) {
          const j = cg.items[s];
          if (j === i || this.deadFlags[j] !== 0) {
            continue;
          }
          if (++looked > LOOK_LIMIT && (friend >= 0 || looked > LOOK_HARD_LIMIT)) {
            break friendSearch;
          }
          const dx = this.x[j] - x;
          const dy = this.y[j] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= friendD2) {
            continue;
          }
          const d = Math.sqrt(d2);
          if (d > 15 && dx * ca + dy * sa < cosHalf * d) {
            continue;
          }
          friend = j;
          friendD2 = d2;
        }
      }
    }
    let other = -1;
    let otherD2 = vision2;
    looked = 0;
    otherSearch: for (let ring = 0; ring <= maxRing; ring++) {
      const near = (ring - 1) * CELL;
      if (near > 0 && near * near >= otherD2) {
        break;
      }
      const cells = fillRing(ringCells, ring, homeCx, homeCy, cg.cols, cg.rows);
      for (let r = 0; r < cells; r++) {
        const first = ringCells[r] * k;
        for (let layer = 0; layer < k; layer++) {
          if (layer === myColony) {
            continue;
          }
          for (let s = cg.cellStart[first + layer]; s < cg.cellStart[first + layer + 1]; s++) {
            const j = cg.items[s];
            if (this.deadFlags[j] !== 0) {
              continue;
            }
            if (++looked > LOOK_LIMIT && (other >= 0 || looked > LOOK_HARD_LIMIT)) {
              break otherSearch;
            }
            const dx = this.x[j] - x;
            const dy = this.y[j] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= otherD2) {
              continue;
            }
            const d = Math.sqrt(d2);
            if (d > 15 && dx * ca + dy * sa < cosHalf * d) {
              continue;
            }
            other = j;
            otherD2 = d2;
          }
        }
      }
    }

    // --- Senses: nearest resource deposit in sight (there are few, so check them all). ---
    let node = -1;
    let nodeD2 = vision2;
    // Workers smell only the resource types their colony needs now (if it needs any), or what they already carry.
    const carried = this.carryType[i];
    const wanted = carried >= 0 ? 1 << carried : this.neededMask[myColony];
    for (let r = 0; r < this.nodes.length; r++) {
      const nd = this.nodes[r];
      if (nd.amount < 1 || (wanted !== 0 && (wanted & (1 << nd.type)) === 0)) {
        continue;
      }
      const dx = nd.x - x;
      const dy = nd.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < nodeD2) {
        node = r;
        nodeD2 = d2;
      }
    }

    const home = this.colonies[myColony];
    const hdx = home.baseX - x;
    const hdy = home.baseY - y;
    const homeDist = Math.sqrt(hdx * hdx + hdy * hdy);

    // --- Fill the brain inputs. Angles are -1..1 (left..right), "near" is 1 when touching, 0 when far. ---
    const inp = this.inputs;
    inp[IN.bias] = 1;
    inp[IN.energy] = this.energy[i] / this.rMaxEnergy[i];
    inp[IN.health] = this.health[i] / this.rMaxHealth[i];
    inp[IN.age] = this.age[i] / this.rLife[i];
    setTarget(inp, IN.plantAngle, plant >= 0, this.fx[plant] - x, this.fy[plant] - y, a, plantD2, vision);
    setTarget(inp, IN.meatAngle, meat >= 0, this.fx[meat] - x, this.fy[meat] - y, a, meatD2, vision);
    setTarget(inp, IN.otherAngle, other >= 0, this.x[other] - x, this.y[other] - y, a, otherD2, vision);
    let relation = "neutral";
    if (other >= 0) {
      relation = this.diplomacy.get(myColony, this.colony[other]);
      inp[IN.otherAlly] = relation === "alliance" ? 1 : relation === "war" ? -1 : 0;
      inp[IN.otherBigger] = clamp((this.rSize[other] - this.rSize[i]) / 6, -1, 1);
    } else {
      inp[IN.otherAlly] = 0;
      inp[IN.otherBigger] = 0;
    }
    setTarget(inp, IN.friendAngle, friend >= 0, this.x[friend] - x, this.y[friend] - y, a, friendD2, vision);
    inp[IN.homeAngle] = angleTo(hdx, hdy, a);
    inp[IN.homeNear] = Math.max(0, 1 - homeDist / 1500);
    inp[IN.carrying] = this.carryCount[i] / this.rCarry[i];
    const nd = node >= 0 ? this.nodes[node] : null;
    setTarget(inp, IN.resAngle, nd !== null, nd ? nd.x - x : 0, nd ? nd.y - y : 0, a, nodeD2, vision);
    inp[IN.clock] = Math.sin(this.age[i] * 0.05);
    inp[IN.season] = season;

    const brainOffset = i * BRAIN_SIZE;
    think(this.brains, brainOffset, inp, this.hidden, this.outputs);
    const out = this.outputs;
    if (this.id[i] === this.selectedId) {
      this.selInputs.set(inp);
      this.selHidden.set(this.hidden);
      this.selOutputs.set(out);
    }

    // --- Actions. ---
    let flags = 0;
    const g = i * GENE_COUNT;
    const size = this.rSize[i];
    let cost = this.moveBody(i, out[OUT.move], out[OUT.turn]);

    // Eat: the nearest plant or meat in reach, whichever gives more energy.
    if (out[OUT.eat] > 0) {
      const diet = this.genes[g + G.diet];
      const reach = size + 5;
      const plantOk = plant >= 0 && plantD2 < reach * reach;
      const meatOk = meat >= 0 && meatD2 < reach * reach;
      const plantEff = 1 - 0.85 * diet;
      const meatEff = 0.15 + 0.85 * diet;
      const target = plantOk && (!meatOk || plantEff >= meatEff) ? plant : meatOk ? meat : -1;
      if (target >= 0) {
        const take = Math.min(this.rEat[i] * THINK_EVERY, this.fe[target]);
        this.fe[target] -= take;
        this.energy[i] += take * (this.ftype[target] === FOOD_MEAT ? meatEff * 1.6 : plantEff);
        flags |= FLAG_EAT;
      }
    }

    // Attack: bite the nearest stranger in reach. Allies are never hurt.
    if (out[OUT.attack] > 0 && other >= 0 && relation !== "alliance") {
      const reach = size + this.rSize[other] + 4;
      if (otherD2 < reach * reach) {
        const aggression = this.genes[g + G.aggression];
        const armor = this.genes[other * GENE_COUNT + G.armor];
        const war = relation === "war" ? 1.25 : 1;
        const damage = (0.4 + 3 * aggression) * (0.5 + size / 12) * (1 - 0.6 * armor) * war * THINK_EVERY;
        this.health[other] -= damage;
        this.diplomacy.damage[myColony * k + this.colony[other]] += damage;
        cost += (0.06 + aggression * 0.05) * THINK_EVERY;
        flags |= FLAG_ATTACK;
        if (this.health[other] <= 0) {
          this.deadFlags[other] = 1;
        }
      }
    }

    // Pick up: take one item from a deposit, or steal from an enemy base during war.
    if (this.pickCooldown[i] > 0) {
      this.pickCooldown[i]--;
    } else if (out[OUT.pickup] > 0 && this.carryCount[i] < this.rCarry[i]) {
      if (nd && nodeD2 < (size + 14) * (size + 14) && (this.carryType[i] < 0 || this.carryType[i] === nd.type)) {
        nd.amount -= 1;
        this.carryType[i] = nd.type;
        this.carryCount[i]++;
        this.pickCooldown[i] = 25;
      } else {
        this.tryRaid(i, myColony);
      }
    }

    // Reproduce: babies get part of the energy and a mutated copy of genes and brain.
    if (this.reproCooldown[i] > 0) {
      this.reproCooldown[i]--;
    } else if (out[OUT.reproduce] > 0 && this.age[i] > MATURITY && this.energy[i] > this.rMaxEnergy[i] * 0.6) {
      this.reproduce(i);
      flags |= FLAG_BABY;
    }

    this.upkeep(i, cost, flags);
  }

  /** Turns and moves a creature, bounces it off the map edges, and returns the energy this cost. */
  private moveBody(i: number, move: number, turn: number): number {
    this.lastMove[i] = move;
    this.lastTurn[i] = turn;
    const a = this.angle[i];
    const x = this.x[i];
    const y = this.y[i];
    const size = this.rSize[i];
    const thrust = move > 0 ? move : move * 0.3;
    const newAngle = a + turn * 0.18;
    this.angle[i] = newAngle > Math.PI ? newAngle - Math.PI * 2 : newAngle < -Math.PI ? newAngle + Math.PI * 2 : newAngle;
    const speed = thrust * this.rSpeed[i];
    let nx = x + Math.cos(this.angle[i]) * speed;
    let ny = y + Math.sin(this.angle[i]) * speed;
    if (nx < size || nx > WORLD_W - size) {
      nx = clamp(nx, size, WORLD_W - size);
      this.angle[i] = Math.PI - this.angle[i];
    }
    if (ny < size || ny > WORLD_H - size) {
      ny = clamp(ny, size, WORLD_H - size);
      this.angle[i] = -this.angle[i];
    }
    this.x[i] = nx;
    this.y[i] = ny;
    const cost = this.rIdleCost[i] + Math.abs(thrust) * this.rSpeed[i] * this.rSpeed[i] * size * 0.0009;
    return cost;
  }

  /** Body upkeep every tick: deliveries and food store at home, walls, healing, energy use, ageing, death. */
  private upkeep(i: number, cost: number, flags: number): void {
    const k = this.settings.colonyCount;
    const myColony = this.colony[i];
    const nx = this.x[i];
    const ny = this.y[i];
    const home = this.colonies[myColony];
    const hdx = home.baseX - nx;
    const hdy = home.baseY - ny;
    const homeDist = Math.sqrt(hdx * hdx + hdy * hdy);
    // At home: drop carried items, share extra energy with the food store, eat from it when hungry.
    const atHome = homeDist < baseRadius(home);
    if (atHome) {
      if (this.carryCount[i] > 0) {
        home.stock[this.carryType[i]] += this.carryCount[i];
        this.energy[i] += DEPOSIT_REWARD * this.carryCount[i];
        this.carryCount[i] = 0;
        this.carryType[i] = -1;
      }
      const maxE = this.rMaxEnergy[i];
      const capacity = foodCapacity(home);
      if (this.energy[i] > maxE * 0.75 && home.food < capacity) {
        const give = (this.energy[i] - maxE * 0.75) * 0.1;
        this.energy[i] -= give;
        home.food = Math.min(capacity, home.food + give * (0.6 + 0.08 * home.levels[1]));
      } else if (this.energy[i] < maxE * 0.3 && home.food > 1) {
        const take = Math.min(1, home.food);
        home.food -= take;
        this.energy[i] += take;
      }
    }

    // Border visits and walls.
    for (let c = 0; c < k; c++) {
      if (c === myColony) {
        continue;
      }
      const base = this.colonies[c];
      if (base.extinct) {
        continue;
      }
      const dx = base.baseX - nx;
      const dy = base.baseY - ny;
      const r = baseRadius(base);
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r * 6) {
        this.diplomacy.incursions[c * k + myColony] += 1;
        if (d2 < r * r && base.levels[2] > 0 && this.diplomacy.get(c, myColony) === "war") {
          this.health[i] -= 0.25 * base.levels[2];
        }
      }
    }

    // Health slowly heals when the creature has energy.
    const maxHealth = this.rMaxHealth[i] * (atHome ? 1 + home.levels[2] * 0.1 : 1);
    if (this.health[i] < maxHealth && this.energy[i] > this.rMaxEnergy[i] * 0.3) {
      this.health[i] = Math.min(maxHealth, this.health[i] + 0.06);
      cost += 0.02;
    }

    this.energy[i] = Math.min(this.rMaxEnergy[i], this.energy[i] - cost);
    this.age[i]++;
    if (this.carryCount[i] > 0) {
      flags |= FLAG_CARRY;
    }
    this.flags[i] = flags;
    if (this.energy[i] <= 0 || this.health[i] <= 0 || this.age[i] > this.rLife[i]) {
      this.deadFlags[i] = 1;
    }
  }

  private tryRaid(i: number, myColony: number): void {
    const k = this.settings.colonyCount;
    for (let c = 0; c < k; c++) {
      const base = this.colonies[c];
      if (c === myColony || base.extinct || this.diplomacy.get(myColony, c) !== "war") {
        continue;
      }
      const dx = base.baseX - this.x[i];
      const dy = base.baseY - this.y[i];
      const r = baseRadius(base);
      if (dx * dx + dy * dy > r * r) {
        continue;
      }
      let best = -1;
      for (let res = 0; res < 3; res++) {
        if (base.stock[res] >= 1 && (this.carryType[i] < 0 || this.carryType[i] === res) && (best < 0 || base.stock[res] > base.stock[best])) {
          best = res;
        }
      }
      if (best >= 0) {
        base.stock[best] -= 1;
        this.carryType[i] = best;
        this.carryCount[i]++;
        this.pickCooldown[i] = 25;
        this.diplomacy.change(myColony, c, -2);
        if (this.rng.next() < 0.05) {
          this.events.push({ tick: this.tick, kind: "raid", text: `${this.colonies[myColony].name} raiders stole from ${base.name}.` });
        }
      }
      return;
    }
  }

  private reproduce(parent: number): void {
    const g = parent * GENE_COUNT;
    const litter = Math.floor(geneValue(G.litter, this.genes[g + G.litter]));
    const invest = geneValue(G.invest, this.genes[g + G.invest]);
    const room = this.settings.maxPopulation - this.count;
    const babies = Math.min(litter, room);
    if (babies <= 0) {
      return;
    }
    const given = this.energy[parent] * invest;
    this.energy[parent] -= given * 1.15;
    this.reproCooldown[parent] = REPRO_COOLDOWN;
    for (let b = 0; b < babies; b++) {
      const slot = this.spawnChild(parent, this.x[parent], this.y[parent]);
      this.energy[slot] = Math.min(this.rMaxEnergy[slot], given / babies);
    }
  }

  /** Makes a mutated child of `parent` in a new slot at the end. Returns the slot. */
  private spawnChild(parent: number, x: number, y: number): number {
    const slot = this.count++;
    const scale = this.settings.mutationScale;
    const parentGenes = this.genes.subarray(parent * GENE_COUNT, (parent + 1) * GENE_COUNT);
    const childGenes = this.genes.subarray(slot * GENE_COUNT, (slot + 1) * GENE_COUNT);
    mutateGenome(parentGenes, childGenes, this.rng, scale);
    mutateBrain(this.brains, parent * BRAIN_SIZE, slot * BRAIN_SIZE, this.rng, scale);
    let speciesId = this.species[parent];
    const sp = this.speciesMap.get(speciesId);
    if (sp && genomeDistance(childGenes, sp.founder) > SPECIES_SPLIT) {
      speciesId = this.newSpecies(this.colony[parent], speciesId, childGenes);
    }
    this.initCreature(slot, this.colony[parent], x + this.rng.gauss() * 4, y + this.rng.gauss() * 4, speciesId, this.generation[parent] + 1);
    this.children[parent]++;
    const colony = this.colonies[this.colony[parent]];
    colony.population++;
    colony.born++;
    return slot;
  }

  /** Every nest level lets the colony turn stored food into one new member, copied from a random member. */
  private nestSpawns(): void {
    for (const colony of this.colonies) {
      if (colony.extinct || colony.population === 0) {
        continue;
      }
      for (let n = 0; n < colony.levels[0]; n++) {
        if (colony.food < 45 || this.count >= this.settings.maxPopulation) {
          break;
        }
        let parent = -1;
        for (let tries = 0; tries < 30 && parent < 0; tries++) {
          const pick = this.rng.int(this.count);
          if (this.colony[pick] === colony.id && this.deadFlags[pick] === 0) {
            parent = pick;
          }
        }
        if (parent < 0) {
          break;
        }
        colony.food -= 45;
        const slot = this.spawnChild(parent, colony.baseX, colony.baseY);
        this.children[parent]--;
        this.energy[slot] = Math.min(this.rMaxEnergy[slot], 40);
      }
    }
  }

  private removeDead(): void {
    let i = 0;
    while (i < this.count) {
      const dead = this.deadFlags[i] !== 0 || this.energy[i] <= 0 || this.health[i] <= 0;
      if (!dead) {
        i++;
        continue;
      }
      // A body is worth more the more it has grown, so a baby that dies at once gives back less than it cost.
      // (Before, every body gave a fixed bonus, and colonies "farmed" energy from dying babies.)
      const size = this.rSize[i];
      const grown = Math.min(1, this.age[i] / MATURITY);
      this.dropMeat(this.x[i], this.y[i], (8 + size * size * 0.8) * grown + Math.max(0, this.energy[i]) * 0.5);
      this.stats.recordDeath(this, i);
      const colony = this.colonies[this.colony[i]];
      colony.population--;
      colony.died++;
      if (colony.population <= 0 && !colony.extinct) {
        colony.extinct = true;
        this.events.push({ tick: this.tick, kind: "extinct", text: `${colony.name} colony died out.` });
      }
      const sp = this.speciesMap.get(this.species[i]);
      if (sp) {
        sp.alive--;
      }
      const last = this.count - 1;
      if (i !== last) {
        this.moveCreature(last, i);
      }
      this.count--;
    }
    if (this.speciesMap.size > 400) {
      for (const [key, sp] of this.speciesMap) {
        if (sp.alive <= 0 && sp.peak < 10 && this.speciesMap.size > 300) {
          this.speciesMap.delete(key);
        }
      }
    }
  }

  private moveCreature(from: number, to: number): void {
    this.x[to] = this.x[from];
    this.y[to] = this.y[from];
    this.angle[to] = this.angle[from];
    this.lastMove[to] = this.lastMove[from];
    this.lastTurn[to] = this.lastTurn[from];
    this.energy[to] = this.energy[from];
    this.health[to] = this.health[from];
    this.age[to] = this.age[from];
    this.colony[to] = this.colony[from];
    this.id[to] = this.id[from];
    this.species[to] = this.species[from];
    this.children[to] = this.children[from];
    this.generation[to] = this.generation[from];
    this.carryType[to] = this.carryType[from];
    this.carryCount[to] = this.carryCount[from];
    this.pickCooldown[to] = this.pickCooldown[from];
    this.reproCooldown[to] = this.reproCooldown[from];
    this.flags[to] = this.flags[from];
    this.deadFlags[to] = this.deadFlags[from];
    this.rSize[to] = this.rSize[from];
    this.rSpeed[to] = this.rSpeed[from];
    this.rVision[to] = this.rVision[from];
    this.rCosHalfFov[to] = this.rCosHalfFov[from];
    this.rEat[to] = this.rEat[from];
    this.rLife[to] = this.rLife[from];
    this.rCarry[to] = this.rCarry[from];
    this.rMaxEnergy[to] = this.rMaxEnergy[from];
    this.rMaxHealth[to] = this.rMaxHealth[from];
    this.rIdleCost[to] = this.rIdleCost[from];
    this.genes.copyWithin(to * GENE_COUNT, from * GENE_COUNT, (from + 1) * GENE_COUNT);
    this.brains.copyWithin(to * BRAIN_SIZE, from * BRAIN_SIZE, (from + 1) * BRAIN_SIZE);
  }

  private updateFood(): void {
    let i = 0;
    while (i < this.foodCount) {
      if (this.ftype[i] === FOOD_MEAT) {
        this.fe[i] -= 0.08;
      }
      if (this.fe[i] > 0.5) {
        i++;
        continue;
      }
      const last = --this.foodCount;
      this.fx[i] = this.fx[last];
      this.fy[i] = this.fy[last];
      this.fe[i] = this.fe[last];
      this.ftype[i] = this.ftype[last];
    }
  }

  /** Finds the creature slot by its id, or -1. */
  indexOfId(id: number): number {
    for (let i = 0; i < this.count; i++) {
      if (this.id[i] === id) {
        return i;
      }
    }
    return -1;
  }

  /** Finds the creature closest to (x, y) within `radius`, or returns 0. */
  pick(x: number, y: number, radius: number): number {
    let best = 0;
    let bestD2 = radius * radius;
    for (let i = 0; i < this.count; i++) {
      const dx = this.x[i] - x;
      const dy = this.y[i] - y;
      const d2 = dx * dx + dy * dy - this.rSize[i] * this.rSize[i];
      if (d2 < bestD2) {
        bestD2 = d2;
        best = this.id[i];
      }
    }
    return best;
  }
}

/** Writes the grid cells that are exactly `ring` steps away from (cx, cy) into `out`. Returns how many. */
export function fillRing(out: Int32Array, ring: number, cx: number, cy: number, cols: number, rows: number): number {
  let n = 0;
  if (ring === 0) {
    if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
      out[n++] = cy * cols + cx;
    }
    return n;
  }
  for (let gx = cx - ring; gx <= cx + ring; gx++) {
    if (gx < 0 || gx >= cols) {
      continue;
    }
    if (cy - ring >= 0) {
      out[n++] = (cy - ring) * cols + gx;
    }
    if (cy + ring < rows) {
      out[n++] = (cy + ring) * cols + gx;
    }
  }
  for (let gy = cy - ring + 1; gy <= cy + ring - 1; gy++) {
    if (gy < 0 || gy >= rows) {
      continue;
    }
    if (cx - ring >= 0) {
      out[n++] = gy * cols + cx - ring;
    }
    if (cx + ring < cols) {
      out[n++] = gy * cols + cx + ring;
    }
  }
  return n;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Angle from the creature's heading to a direction, as -1 (left, behind) .. 1 (right, behind). */
function angleTo(dx: number, dy: number, heading: number): number {
  let d = Math.atan2(dy, dx) - heading;
  if (d > Math.PI) {
    d -= Math.PI * 2;
  } else if (d < -Math.PI) {
    d += Math.PI * 2;
  }
  return d / Math.PI;
}

function setTarget(inp: Float32Array, at: number, found: boolean, dx: number, dy: number, heading: number, d2: number, range: number): void {
  if (!found) {
    inp[at] = 0;
    inp[at + 1] = 0;
    return;
  }
  inp[at] = angleTo(dx, dy, heading);
  inp[at + 1] = 1 - Math.sqrt(d2) / range;
}
