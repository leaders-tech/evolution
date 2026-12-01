/*
This file tests the seeded random number generator.
Edit this file when rng.ts changes.
Copy a test pattern here when you add tests for another small pure helper.
*/

import { describe, expect, it } from "vitest";
import { Rng } from "./rng";

describe("Rng", () => {
  it("gives the same numbers for the same seed", () => {
    const a = new Rng(7);
    const b = new Rng(7);
    for (let i = 0; i < 100; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it("gives different numbers for different seeds", () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });

  it("stays inside its ranges", () => {
    const rng = new Rng(3);
    for (let i = 0; i < 1000; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const r = rng.range(5, 6);
      expect(r).toBeGreaterThanOrEqual(5);
      expect(r).toBeLessThan(6);
      expect(rng.int(4)).toBeLessThan(4);
      expect(Math.abs(rng.gauss())).toBeLessThanOrEqual(3.47);
    }
  });

  it("can continue from a saved state", () => {
    const rng = new Rng(9);
    rng.next();
    const copy = new Rng(1);
    copy.state = rng.state;
    expect(copy.next()).toBe(rng.next());
  });
});
