/*
This file is the colony "government": stockpiles, buildings at the base, and diplomacy between colonies.
Edit this file when you change building costs, building effects, trade rules, or how war and alliances start.
Copy one entry in BUILDINGS when you add another building type, then use its level in world.ts.
*/

export const RESOURCES = ["wood", "stone", "crystal"] as const;
export type ResourceIndex = 0 | 1 | 2;
export const RESOURCE_COLORS = ["#f59e0b", "#94a3b8", "#22d3ee"];

export const BUILDINGS = [
  { key: "nest", label: "Nest", help: "Spawns new members from the food store. Higher level = more spawns and a bigger base." },
  { key: "store", label: "Food store", help: "Members drop extra energy here and hungry members eat from it. Higher level = more room." },
  { key: "wall", label: "Walls", help: "Hurts enemies at war inside the base and protects members at home." },
] as const;
export const MAX_BUILDING_LEVEL = 5;

export type Relation = "war" | "neutral" | "alliance";

export type Colony = {
  id: number;
  name: string;
  hue: number;
  baseX: number;
  baseY: number;
  stock: [number, number, number];
  food: number;
  levels: [number, number, number];
  target: number;
  population: number;
  born: number;
  died: number;
  extinct: boolean;
};

export type SimEvent = { tick: number; kind: "build" | "trade" | "war" | "peace" | "alliance" | "extinct" | "raid"; text: string };

export const COLONY_NAMES = ["Azure", "Rose", "Amber", "Jade", "Violet", "Ember"];
export const COLONY_HUES = [195, 330, 45, 140, 270, 15];

export function createColony(id: number, baseX: number, baseY: number): Colony {
  return {
    id,
    name: COLONY_NAMES[id],
    hue: COLONY_HUES[id],
    baseX,
    baseY,
    stock: [6, 2, 0],
    food: 60,
    levels: [1, 0, 0],
    target: 1,
    population: 0,
    born: 0,
    died: 0,
    extinct: false,
  };
}

export function baseRadius(colony: Colony): number {
  return 60 + colony.levels[0] * 10 + colony.levels[2] * 4;
}

export function foodCapacity(colony: Colony): number {
  return 80 + colony.levels[1] * 220;
}

/** Cost to raise `building` from level `level` to level + 1, as [wood, stone, crystal]. */
export function buildingCost(building: number, level: number): [number, number, number] {
  const next = level + 1;
  const crystal = level >= 2 ? 2 * (level - 1) : 0;
  if (building === 0) {
    return [8 * next, 3 * next, crystal];
  }
  if (building === 1) {
    return [10 * next, 2 * next, crystal];
  }
  return [4 * next, 8 * next, crystal];
}

export function canAfford(colony: Colony, cost: [number, number, number]): boolean {
  return colony.stock[0] >= cost[0] && colony.stock[1] >= cost[1] && colony.stock[2] >= cost[2];
}

export function pairIndex(count: number, a: number, b: number): number {
  return a * count + b;
}

export class Diplomacy {
  readonly count: number;
  /** Relation score from -100 (hate) to 100 (best friends). Same value at [a][b] and [b][a]. */
  readonly score: Float32Array;
  readonly status: Relation[];
  /** Damage and border visits collected since the last diplomacy round. */
  readonly damage: Float32Array;
  readonly incursions: Float32Array;

  constructor(count: number) {
    this.count = count;
    this.score = new Float32Array(count * count);
    this.status = new Array<Relation>(count * count).fill("neutral");
    this.damage = new Float32Array(count * count);
    this.incursions = new Float32Array(count * count);
  }

  get(a: number, b: number): Relation {
    return this.status[pairIndex(this.count, a, b)];
  }

  change(a: number, b: number, delta: number): void {
    const value = Math.max(-100, Math.min(100, this.score[pairIndex(this.count, a, b)] + delta));
    this.score[pairIndex(this.count, a, b)] = value;
    this.score[pairIndex(this.count, b, a)] = value;
  }

  setStatus(a: number, b: number, status: Relation): void {
    this.status[pairIndex(this.count, a, b)] = status;
    this.status[pairIndex(this.count, b, a)] = status;
  }
}

function targetCost(colony: Colony): [number, number, number] {
  return buildingCost(colony.target, colony.levels[colony.target]);
}

/** What the colony still misses for its next building, as [wood, stone, crystal]. */
export function needs(colony: Colony): [number, number, number] {
  const cost = targetCost(colony);
  return [Math.max(0, cost[0] - colony.stock[0]), Math.max(0, cost[1] - colony.stock[1]), Math.max(0, cost[2] - colony.stock[2])];
}

export function surplus(colony: Colony): [number, number, number] {
  const cost = targetCost(colony);
  return [Math.max(0, colony.stock[0] - cost[0] - 2), Math.max(0, colony.stock[1] - cost[1] - 2), Math.max(0, colony.stock[2] - cost[2] - 1)];
}

function atWarWithAnyone(colonies: Colony[], diplomacy: Diplomacy, id: number): boolean {
  return colonies.some((other) => other.id !== id && !other.extinct && diplomacy.get(id, other.id) === "war");
}

/** Picks what to build next and builds it if the stock is big enough. */
export function planAndBuild(colonies: Colony[], diplomacy: Diplomacy, tick: number, events: SimEvent[]): void {
  for (const colony of colonies) {
    if (colony.extinct) {
      continue;
    }
    const war = atWarWithAnyone(colonies, diplomacy, colony.id);
    const scores = [colony.population < 40 ? 2.2 : 1.2, colony.levels[1] === 0 ? 2 : colony.food > foodCapacity(colony) * 0.8 ? 1.6 : 1, war ? 2.4 : 0.6];
    let best = -1;
    for (let b = 0; b < 3; b++) {
      const score = scores[b] / (1 + colony.levels[b] * 0.5);
      if (colony.levels[b] < MAX_BUILDING_LEVEL && (best < 0 || score > scores[best] / (1 + colony.levels[best] * 0.5))) {
        best = b;
      }
    }
    if (best < 0) {
      continue;
    }
    colony.target = best;
    const cost = buildingCost(best, colony.levels[best]);
    if (canAfford(colony, cost)) {
      for (let r = 0; r < 3; r++) {
        colony.stock[r] -= cost[r];
      }
      colony.levels[best] += 1;
      events.push({ tick, kind: "build", text: `${colony.name} built ${BUILDINGS[best].label} level ${colony.levels[best]}.` });
    }
  }
}

/**
 * `a` sells a spare resource that `b` needs. `b` pays with something `a` needs, or else with its own biggest spare pile.
 * Both sides gain, so relations get better.
 */
export function trade(a: Colony, b: Colony, diplomacy: Diplomacy, tick: number, events: SimEvent[]): boolean {
  const needA = needs(a);
  const needB = needs(b);
  const extraA = surplus(a);
  const extraB = surplus(b);
  let give = -1;
  let take = -1;
  for (let r = 0; r < 3; r++) {
    if (extraA[r] >= 1 && needB[r] >= 1 && (give < 0 || needB[r] > needB[give])) {
      give = r;
    }
  }
  if (give < 0) {
    return false;
  }
  for (let r = 0; r < 3; r++) {
    if (r === give || extraB[r] < 1) {
      continue;
    }
    const score = extraB[r] + (needA[r] >= 1 ? 1000 : 0);
    if (take < 0 || score > extraB[take] + (needA[take] >= 1 ? 1000 : 0)) {
      take = r;
    }
  }
  if (take < 0) {
    return false;
  }
  const giveAmount = Math.max(1, Math.floor(Math.min(extraA[give], needB[give], 6)));
  const takeAmount = Math.max(1, Math.floor(Math.min(extraB[take], needA[take] >= 1 ? needA[take] : giveAmount, 6)));
  a.stock[give] -= giveAmount;
  b.stock[give] += giveAmount;
  b.stock[take] -= takeAmount;
  a.stock[take] += takeAmount;
  diplomacy.change(a.id, b.id, 8);
  events.push({
    tick,
    kind: "trade",
    text: `${a.name} traded ${giveAmount} ${RESOURCES[give]} to ${b.name} for ${takeAmount} ${RESOURCES[take]}.`,
  });
  return true;
}

function gift(from: Colony, to: Colony, diplomacy: Diplomacy, tick: number, events: SimEvent[]): void {
  const extra = surplus(from);
  const need = needs(to);
  for (let r = 0; r < 3; r++) {
    const amount = Math.floor(Math.min(extra[r], need[r], 3));
    if (amount >= 1) {
      from.stock[r] -= amount;
      to.stock[r] += amount;
      diplomacy.change(from.id, to.id, 3);
      events.push({ tick, kind: "trade", text: `${from.name} helped ally ${to.name} with ${amount} ${RESOURCES[r]}.` });
      return;
    }
  }
}

/** One diplomacy round: fights and border visits hurt relations, trade and common enemies help them. */
export function diplomacyRound(colonies: Colony[], diplomacy: Diplomacy, tick: number, events: SimEvent[]): void {
  const n = colonies.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const A = colonies[a];
      const B = colonies[b];
      if (A.extinct || B.extinct) {
        continue;
      }
      const ab = pairIndex(n, a, b);
      const ba = pairIndex(n, b, a);
      diplomacy.score[ab] *= 0.97;
      diplomacy.score[ba] = diplomacy.score[ab];
      const hurt = diplomacy.damage[ab] + diplomacy.damage[ba];
      const visits = diplomacy.incursions[ab] + diplomacy.incursions[ba];
      // Fights and visits near the base make relations worse. A quiet round makes them a little better.
      diplomacy.change(a, b, -Math.min(12, hurt * 0.03) - Math.min(5, visits * 0.0015) + (hurt < 1 ? 2.5 : 0));
      diplomacy.damage[ab] = 0;
      diplomacy.damage[ba] = 0;
      diplomacy.incursions[ab] = 0;
      diplomacy.incursions[ba] = 0;

      const status = diplomacy.get(a, b);
      if (status !== "war") {
        const traded = trade(A, B, diplomacy, tick, events) || trade(B, A, diplomacy, tick, events);
        if (!traded && status === "alliance") {
          gift(A, B, diplomacy, tick, events);
          gift(B, A, diplomacy, tick, events);
        }
      }
      for (const C of colonies) {
        if (C.id !== a && C.id !== b && !C.extinct && diplomacy.get(a, C.id) === "war" && diplomacy.get(b, C.id) === "war") {
          diplomacy.change(a, b, 3);
        }
      }
      updateStatus(A, B, diplomacy, tick, events);
    }
  }
}

function updateStatus(A: Colony, B: Colony, diplomacy: Diplomacy, tick: number, events: SimEvent[]): void {
  const score = diplomacy.score[pairIndex(diplomacy.count, A.id, B.id)];
  const status = diplomacy.get(A.id, B.id);
  if (status === "neutral" && score <= -35) {
    diplomacy.setStatus(A.id, B.id, "war");
    events.push({ tick, kind: "war", text: `${A.name} and ${B.name} are now at war.` });
  } else if (status === "neutral" && score >= 35) {
    diplomacy.setStatus(A.id, B.id, "alliance");
    events.push({ tick, kind: "alliance", text: `${A.name} and ${B.name} signed an alliance.` });
  } else if (status === "war" && score > -10) {
    diplomacy.setStatus(A.id, B.id, "neutral");
    events.push({ tick, kind: "peace", text: `${A.name} and ${B.name} made peace.` });
  } else if (status === "alliance" && score < 10) {
    diplomacy.setStatus(A.id, B.id, "neutral");
    events.push({ tick, kind: "peace", text: `The alliance of ${A.name} and ${B.name} ended.` });
  }
}
