/*
This file keeps the world settings a player can change before starting a new world, plus safe default values.
Edit this file when you add a new setting to the "New world" form.
Copy one field (type, default, and limits) when you add another setting.
*/

export type SimSettings = {
  seed: number;
  colonyCount: number;
  startPerColony: number;
  maxPopulation: number;
  plantGrowth: number;
  plantEnergy: number;
  seasons: boolean;
  resourceAmount: number;
  mutationScale: number;
  colonyDiversity: number;
};

export const DEFAULT_SETTINGS: SimSettings = {
  seed: 42,
  colonyCount: 4,
  startPerColony: 60,
  maxPopulation: 12000,
  plantGrowth: 12,
  plantEnergy: 30,
  seasons: true,
  resourceAmount: 1,
  mutationScale: 1,
  colonyDiversity: 0.6,
};

export type SettingLimit = { key: keyof SimSettings; label: string; min: number; max: number; step: number; help: string };

export const SETTING_LIMITS: SettingLimit[] = [
  { key: "seed", label: "Seed", min: 1, max: 999999, step: 1, help: "Same seed and settings give the same world." },
  { key: "colonyCount", label: "Colonies", min: 2, max: 6, step: 1, help: "How many colonies start on the map." },
  { key: "startPerColony", label: "Start creatures per colony", min: 10, max: 200, step: 1, help: "Creatures at each base at the start." },
  { key: "maxPopulation", label: "Safety limit", min: 200, max: 20000, step: 100, help: "Only a safety net. Normally food limits how many creatures live." },
  { key: "plantGrowth", label: "Plant growth", min: 1, max: 50, step: 1, help: "New plants per tick. More food means a bigger population." },
  { key: "plantEnergy", label: "Plant energy", min: 10, max: 80, step: 1, help: "Energy in one plant." },
  { key: "resourceAmount", label: "Resources", min: 0.2, max: 3, step: 0.1, help: "How rich the wood, stone, and crystal deposits are." },
  { key: "mutationScale", label: "Mutation strength", min: 0.2, max: 3, step: 0.1, help: "Multiplies all mutations." },
  { key: "colonyDiversity", label: "Colony difference", min: 0, max: 1, step: 0.05, help: "How different the starting colonies are." },
];

/** Keeps every number inside its allowed range, so bad input cannot break the simulation. */
export function cleanSettings(raw: Partial<SimSettings>): SimSettings {
  const result: SimSettings = { ...DEFAULT_SETTINGS };
  for (const limit of SETTING_LIMITS) {
    const value = Number(raw[limit.key]);
    if (Number.isFinite(value)) {
      const clamped = Math.min(limit.max, Math.max(limit.min, value));
      (result[limit.key] as number) = limit.step >= 1 ? Math.round(clamped) : clamped;
    }
  }
  if (typeof raw.seasons === "boolean") {
    result.seasons = raw.seasons;
  }
  return result;
}
