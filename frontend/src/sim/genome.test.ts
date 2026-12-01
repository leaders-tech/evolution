/*
This file tests genes: value ranges, mutation limits, and genome distance.
Edit this file when genome.ts changes.
Copy a test pattern here when you add another gene rule.
*/

import { describe, expect, it } from "vitest";
import { G, GENES, GENE_COUNT, geneValue, genomeDistance, mutateGenome, randomColonyGenome } from "./genome";
import { Rng } from "./rng";

describe("genome", () => {
  it("maps 0..1 to the real gene range", () => {
    for (let g = 0; g < GENE_COUNT; g++) {
      expect(geneValue(g, 0)).toBe(GENES[g].min);
      expect(geneValue(g, 1)).toBeCloseTo(GENES[g].max);
    }
  });

  it("keeps every gene between 0 and 1 after many mutations", () => {
    const rng = new Rng(5);
    let genome = randomColonyGenome(rng, 1);
    for (let i = 0; i < 500; i++) {
      const child = new Float32Array(GENE_COUNT);
      mutateGenome(genome, child, rng, 3);
      genome = child;
    }
    for (const value of genome) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("children are close to the parent but not always equal", () => {
    const rng = new Rng(11);
    const parent = randomColonyGenome(rng, 0.5);
    const child = new Float32Array(GENE_COUNT);
    mutateGenome(parent, child, rng, 1);
    expect(genomeDistance(parent, child)).toBeLessThan(0.3);
    let changed = 0;
    for (let i = 0; i < 20; i++) {
      mutateGenome(parent, child, rng, 1);
      changed += genomeDistance(parent, child) > 0 ? 1 : 0;
    }
    expect(changed).toBeGreaterThan(15);
  });

  it("starting colonies are calm plant eaters", () => {
    const genome = randomColonyGenome(new Rng(2), 1);
    expect(genome[G.diet]).toBeLessThan(0.4);
    expect(genome[G.aggression]).toBeLessThan(0.55);
  });

  it("distance ignores color and mutation rate", () => {
    const a = new Float32Array(GENE_COUNT).fill(0.5);
    const b = new Float32Array(a);
    b[G.hue] = 1;
    b[G.mutation] = 0;
    expect(genomeDistance(a, b)).toBe(0);
    b[G.size] = 0.8;
    expect(genomeDistance(a, b)).toBeCloseTo(0.3);
  });
});
