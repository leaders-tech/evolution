/*
This file makes small fake simulation data for unit tests of panels and pages.
Edit this file when ColonySummary, SelectedInfo, or StatsData get new fields.
Copy a builder function here when tests need another kind of fake data.
*/

import { BRAIN_SIZE, N_HID, N_IN, N_OUT } from "../../sim/brain";
import { GENES } from "../../sim/genome";
import type { ColonySummary, SelectedInfo } from "../../sim/protocol";
import type { StatsData } from "../../sim/stats";

export function fakeColonies(): ColonySummary[] {
  return [
    {
      id: 0,
      name: "Azure",
      hue: 195,
      baseX: 100,
      baseY: 100,
      radius: 70,
      population: 120,
      born: 300,
      died: 200,
      extinct: false,
      stock: [12.5, 3, 1],
      food: 40,
      levels: [2, 1, 0],
      target: "Walls",
    },
    {
      id: 1,
      name: "Rose",
      hue: 330,
      baseX: 900,
      baseY: 900,
      radius: 60,
      population: 0,
      born: 50,
      died: 110,
      extinct: true,
      stock: [0, 0, 0],
      food: 0,
      levels: [1, 0, 0],
      target: "Nest",
    },
  ];
}

export function fakeSelected(): SelectedInfo {
  return {
    id: 77,
    colony: 0,
    species: 3,
    generation: 12,
    age: 640,
    energy: 50,
    maxEnergy: 100,
    health: 30,
    maxHealth: 60,
    children: 4,
    carryType: 1,
    carryCount: 2,
    x: 10,
    y: 10,
    angle: 0,
    vision: 120,
    fov: 2,
    genes: GENES.map((g) => (g.min + g.max) / 2),
    inputs: new Array(N_IN).fill(0.5),
    hidden: new Array(N_HID).fill(-0.2),
    outputs: new Array(N_OUT).fill(0.3),
    brain: new Float32Array(BRAIN_SIZE).fill(1),
  };
}

export function fakeStats(): StatsData {
  return {
    interval: 50,
    samples: [0, 50, 100].map((tick, index) => ({
      tick,
      pop: [100 + index, 50 - index],
      traits: [GENES.map((g) => g.min + index), GENES.map((g) => g.max - index)],
      stock: [
        [1, 2, 3, 4],
        [5, 6, 7, 8],
      ],
      levels: [
        [1, 0, 0],
        [1, 1, 0],
      ],
      relations: [index * 10],
      species: 2 + index,
      plants: 1200,
    })),
    deaths: [],
  };
}
