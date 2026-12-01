/*
This file tests that world settings are cleaned into safe ranges.
Edit this file when settings.ts changes.
Copy a test pattern here when you add another setting.
*/

import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, cleanSettings } from "./settings";

describe("cleanSettings", () => {
  it("keeps good values", () => {
    expect(cleanSettings(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps, rounds, and fills missing values", () => {
    const clean = cleanSettings({ colonyCount: 99, seed: 3.7, mutationScale: -5, seasons: false });
    expect(clean.colonyCount).toBe(6);
    expect(clean.seed).toBe(4);
    expect(clean.mutationScale).toBe(0.2);
    expect(clean.seasons).toBe(false);
    expect(clean.plantEnergy).toBe(DEFAULT_SETTINGS.plantEnergy);
  });

  it("ignores values that are not numbers", () => {
    expect(cleanSettings({ colonyCount: "lots" as unknown as number }).colonyCount).toBe(DEFAULT_SETTINGS.colonyCount);
  });
});
