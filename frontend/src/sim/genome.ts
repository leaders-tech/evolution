/*
This file lists every gene a creature has, the real range of each gene, and how genes mutate.
Edit this file when you add a new gene or change a gene range. Also update GENE_COUNT users in world.ts.
Copy one entry in GENES when you add another gene.
*/

import { Rng } from "./rng";

export type GeneInfo = {
  key: string;
  label: string;
  min: number;
  max: number;
  unit: string;
  help: string;
};

// Genes are stored as numbers from 0 to 1. `geneValue` turns them into real values from min to max.
export const GENES: GeneInfo[] = [
  { key: "size", label: "Size", min: 3, max: 12, unit: "px", help: "Big bodies store more energy and hit harder, but cost more to keep alive." },
  { key: "speed", label: "Speed", min: 0.6, max: 4, unit: "px/tick", help: "Fast creatures reach food first, but moving fast burns a lot of energy." },
  { key: "vision", label: "Vision range", min: 40, max: 260, unit: "px", help: "How far the creature can see. Good eyes cost energy." },
  { key: "fov", label: "Vision angle", min: 0.5, max: 3.1, unit: "rad", help: "How wide the creature can see. Wide eyes cost energy." },
  { key: "eatRate", label: "Metabolism", min: 0.6, max: 4, unit: "energy/tick", help: "How fast the creature eats. Fast digestion costs energy all the time." },
  { key: "litter", label: "Litter size", min: 1, max: 4.99, unit: "babies", help: "How many babies are born at once." },
  { key: "invest", label: "Baby energy", min: 0.15, max: 0.65, unit: "share", help: "Which part of the parent's energy goes to the babies." },
  { key: "lifespan", label: "Lifespan", min: 1500, max: 7000, unit: "ticks", help: "How long the creature can live. Long life costs a little energy." },
  { key: "aggression", label: "Aggression", min: 0, max: 1, unit: "", help: "How hard the creature bites. Strong jaws cost energy." },
  { key: "diet", label: "Diet", min: 0, max: 1, unit: "0 plant / 1 meat", help: "0 eats only plants well, 1 eats only meat well." },
  { key: "armor", label: "Armor", min: 0, max: 1, unit: "", help: "Blocks damage, but makes the creature slower." },
  { key: "mutation", label: "Mutation rate", min: 0.01, max: 0.25, unit: "", help: "How much babies differ from parents." },
  { key: "hue", label: "Color shift", min: -40, max: 40, unit: "deg", help: "Small color change. Shows family lines." },
  { key: "carry", label: "Carry power", min: 1, max: 3.99, unit: "items", help: "How many resource items the creature can carry. Strong backs cost energy." },
];

export const GENE_COUNT = GENES.length;

export const G = {
  size: 0,
  speed: 1,
  vision: 2,
  fov: 3,
  eatRate: 4,
  litter: 5,
  invest: 6,
  lifespan: 7,
  aggression: 8,
  diet: 9,
  armor: 10,
  mutation: 11,
  hue: 12,
  carry: 13,
} as const;

export function geneValue(gene: number, normalized: number): number {
  const info = GENES[gene];
  return info.min + (info.max - info.min) * normalized;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** A starting genome for a colony: a random "strategy" around the middle of every range. */
export function randomColonyGenome(rng: Rng, diversity: number): Float32Array {
  const genome = new Float32Array(GENE_COUNT);
  for (let i = 0; i < GENE_COUNT; i++) {
    genome[i] = clamp01(0.5 + (rng.next() - 0.5) * diversity);
  }
  // Every colony starts mostly as plant eaters with low aggression, so the first minutes are calm.
  genome[G.diet] = clamp01(0.15 + rng.next() * 0.2 * diversity);
  genome[G.aggression] = clamp01(0.2 + rng.next() * 0.3 * diversity);
  genome[G.mutation] = 0.3;
  genome[G.hue] = 0.5;
  return genome;
}

/** Copies `parent` into `child` (both slices of length GENE_COUNT) with small random changes. */
export function mutateGenome(parent: Float32Array, child: Float32Array, rng: Rng, scale: number): void {
  const rate = geneValue(G.mutation, parent[G.mutation]) * scale;
  for (let i = 0; i < GENE_COUNT; i++) {
    let value = parent[i];
    if (rng.next() < 0.5) {
      value += rng.gauss() * rate * 0.5;
    }
    child[i] = clamp01(value);
  }
}

/** How different two genomes are (0 = same). Used to split species. */
export function genomeDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < GENE_COUNT; i++) {
    if (i === G.mutation || i === G.hue) {
      continue;
    }
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}
