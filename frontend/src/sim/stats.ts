/*
This file collects numbers for the charts: population, average genes, stockpiles, relations, and dead creature records.
Edit this file when a chart needs a new number. Add it to `StatsSample` and fill it in `sample`.
Do not copy this file. Extend `StatsSample` instead.
*/

import { GENE_COUNT, geneValue } from "./genome";
import type { World } from "./world";

export type StatsSample = {
  tick: number;
  /** Members per colony. */
  pop: number[];
  /** Average real gene value per colony, then per gene: traits[colony][gene]. */
  traits: (number | null)[][];
  /** [wood, stone, crystal, food] per colony. */
  stock: number[][];
  /** [nest, store, wall] level per colony. */
  levels: number[][];
  /** Relation score for every pair a < b, in order (0,1), (0,2), ... */
  relations: number[];
  species: number;
  plants: number;
};

// A dead creature: its real gene values, then the number of babies, its age at death, and its colony.
export const DEATH_FIELDS = GENE_COUNT + 3;
export const MAX_DEATHS = 1500;

export type StatsData = { interval: number; samples: StatsSample[]; deaths: number[] };

const MAX_SAMPLES = 600;

function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

export class StatsRecorder {
  interval = 50;
  samples: StatsSample[] = [];
  deaths: Float32Array = new Float32Array(MAX_DEATHS * DEATH_FIELDS);
  deathCount = 0;
  deathHead = 0;
  readonly colonyCount: number;

  constructor(colonyCount: number) {
    this.colonyCount = colonyCount;
  }

  sample(world: World): void {
    const k = this.colonyCount;
    const pop = new Array<number>(k).fill(0);
    const sums = Array.from({ length: k }, () => new Array<number>(GENE_COUNT).fill(0));
    for (let i = 0; i < world.count; i++) {
      const c = world.colony[i];
      pop[c]++;
      const base = i * GENE_COUNT;
      for (let g = 0; g < GENE_COUNT; g++) {
        sums[c][g] += world.genes[base + g];
      }
    }
    const traits = sums.map((row, c) => row.map((sum, g) => (pop[c] > 0 ? round(geneValue(g, sum / pop[c]), 3) : null)));
    const relations: number[] = [];
    for (let a = 0; a < k; a++) {
      for (let b = a + 1; b < k; b++) {
        relations.push(round(world.diplomacy.score[a * k + b], 1));
      }
    }
    let species = 0;
    for (const sp of world.speciesMap.values()) {
      if (sp.alive > 0) {
        species++;
      }
    }
    this.samples.push({
      tick: world.tick,
      pop,
      traits,
      stock: world.colonies.map((c) => [round(c.stock[0], 1), round(c.stock[1], 1), round(c.stock[2], 1), round(c.food, 1)]),
      levels: world.colonies.map((c) => [...c.levels]),
      relations,
      species,
      plants: world.foodCount,
    });
    // Keep memory small: when there are too many samples, drop every second one and sample half as often.
    if (this.samples.length > MAX_SAMPLES) {
      this.samples = this.samples.filter((_, index) => index % 2 === 0);
      this.interval *= 2;
    }
  }

  recordDeath(world: World, slot: number): void {
    const at = this.deathHead * DEATH_FIELDS;
    const base = slot * GENE_COUNT;
    for (let g = 0; g < GENE_COUNT; g++) {
      this.deaths[at + g] = geneValue(g, world.genes[base + g]);
    }
    this.deaths[at + GENE_COUNT] = world.children[slot];
    this.deaths[at + GENE_COUNT + 1] = world.age[slot];
    this.deaths[at + GENE_COUNT + 2] = world.colony[slot];
    this.deathHead = (this.deathHead + 1) % MAX_DEATHS;
    this.deathCount = Math.min(MAX_DEATHS, this.deathCount + 1);
  }

  /** Plain data for the charts and for saving. */
  toData(): StatsData {
    const deaths: number[] = [];
    for (let i = 0; i < this.deathCount * DEATH_FIELDS; i++) {
      deaths.push(round(this.deaths[i], 3));
    }
    return { interval: this.interval, samples: this.samples, deaths };
  }

  load(data: StatsData): void {
    this.interval = data.interval;
    this.samples = data.samples;
    this.deathCount = Math.min(MAX_DEATHS, Math.floor(data.deaths.length / DEATH_FIELDS));
    this.deaths.fill(0);
    this.deaths.set(data.deaths.slice(0, this.deathCount * DEATH_FIELDS));
    this.deathHead = this.deathCount % MAX_DEATHS;
  }
}
