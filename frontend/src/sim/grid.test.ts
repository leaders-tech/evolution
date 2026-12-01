/*
This file tests the spatial grid and the ring search helper.
Edit this file when grid.ts or `fillRing` in world.ts changes.
Copy a test pattern here when you add another search helper.
*/

import { describe, expect, it } from "vitest";
import { SpatialGrid } from "./grid";
import { fillRing } from "./world";

describe("SpatialGrid", () => {
  it("finds every point near a position", () => {
    const xs = new Float32Array([10, 70, 500, 130, 15]);
    const ys = new Float32Array([10, 10, 500, 130, 20]);
    const grid = new SpatialGrid(1000, 1000, 64, 2);
    grid.rebuild(xs, ys, xs.length);
    const found: number[] = [];
    grid.query(20, 20, 50, (i) => found.push(i));
    expect(found.sort()).toEqual([0, 1, 4]);
  });

  it("keeps layers apart", () => {
    const xs = new Float32Array([10, 12, 14]);
    const ys = new Float32Array([10, 12, 14]);
    const layers = new Int32Array([0, 1, 1]);
    const grid = new SpatialGrid(100, 100, 50, 3, 2);
    grid.rebuild(xs, ys, 3, layers);
    const cell = grid.cellIndex(10, 10);
    const layer1: number[] = [];
    for (let s = grid.cellStart[cell * 2 + 1]; s < grid.cellStart[cell * 2 + 2]; s++) {
      layer1.push(grid.items[s]);
    }
    expect(layer1.sort()).toEqual([1, 2]);
  });

  it("clamps points outside the map into edge cells", () => {
    const grid = new SpatialGrid(100, 100, 50, 2);
    expect(grid.cellIndex(-5, -5)).toBe(0);
    expect(grid.cellIndex(500, 500)).toBe(3);
  });
});

describe("fillRing", () => {
  it("returns the center for ring 0 and the border for ring 1", () => {
    const out = new Int32Array(64);
    expect(fillRing(out, 0, 5, 5, 10, 10)).toBe(1);
    expect(out[0]).toBe(55);
    const n = fillRing(out, 1, 5, 5, 10, 10);
    expect(n).toBe(8);
    expect(new Set(out.subarray(0, n))).toEqual(new Set([44, 45, 46, 54, 56, 64, 65, 66]));
  });

  it("skips cells outside the grid", () => {
    const out = new Int32Array(64);
    expect(fillRing(out, 1, 0, 0, 10, 10)).toBe(3);
  });
});
