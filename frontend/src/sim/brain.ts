/*
This file is the small neural network "brain" of every creature: senses in, actions out.
Edit this file when you add a new sense (input) or a new action (output). Then fill it in world.ts `think`.
Do not copy this file. Add new inputs or outputs to the lists below instead.
*/

import { Rng } from "./rng";

export const INPUTS = [
  "Bias",
  "Energy",
  "Health",
  "Age",
  "Plant angle",
  "Plant near",
  "Meat angle",
  "Meat near",
  "Stranger angle",
  "Stranger near",
  "Stranger is ally",
  "Stranger bigger",
  "Friend angle",
  "Friend near",
  "Home angle",
  "Home near",
  "Carrying",
  "Resource angle",
  "Resource near",
  "Clock",
  "Season",
] as const;

export const OUTPUTS = ["Move", "Turn", "Eat", "Attack", "Reproduce", "Pick up"] as const;

export const N_IN = INPUTS.length;
export const N_HID = 12;
export const N_OUT = OUTPUTS.length;
// Layer 1: N_IN x N_HID weights. Layer 2: (N_HID + 1 bias) x N_OUT weights.
export const W1_SIZE = N_IN * N_HID;
export const BRAIN_SIZE = W1_SIZE + (N_HID + 1) * N_OUT;

export const IN = {
  bias: 0,
  energy: 1,
  health: 2,
  age: 3,
  plantAngle: 4,
  plantNear: 5,
  meatAngle: 6,
  meatNear: 7,
  otherAngle: 8,
  otherNear: 9,
  otherAlly: 10,
  otherBigger: 11,
  friendAngle: 12,
  friendNear: 13,
  homeAngle: 14,
  homeNear: 15,
  carrying: 16,
  resAngle: 17,
  resNear: 18,
  clock: 19,
  season: 20,
} as const;

export const OUT = { move: 0, turn: 1, eat: 2, attack: 3, reproduce: 4, pickup: 5 } as const;

function w1(input: number, hidden: number): number {
  return input * N_HID + hidden;
}

function w2(hidden: number, output: number): number {
  return W1_SIZE + hidden * N_OUT + output;
}

/**
 * Writes a starting brain with simple "instincts" into `brain` at `offset`, plus random noise.
 * Without instincts most first creatures would spin in place and starve before evolution can start.
 */
export function writeStarterBrain(brain: Float32Array, offset: number, rng: Rng, noise: number): void {
  const b = brain.subarray(offset, offset + BRAIN_SIZE);
  for (let i = 0; i < BRAIN_SIZE; i++) {
    b[i] = rng.gauss() * noise;
  }
  // Hidden 0 and 8: turn to plants, but only while the hands are empty.
  // Two neurons with opposite signs act like a switch: together they give 2*tanh(3*angle) or almost 0.
  b[w1(IN.plantAngle, 0)] += 3;
  b[w1(IN.carrying, 0)] -= 3;
  b[w1(IN.plantAngle, 8)] -= 3;
  b[w1(IN.carrying, 8)] -= 3;
  // Hidden 1 and 9: turn home, but only while carrying something.
  b[w1(IN.homeAngle, 1)] += 3;
  b[w1(IN.carrying, 1)] += 3;
  b[w1(IN.bias, 1)] -= 3;
  b[w1(IN.homeAngle, 9)] -= 3;
  b[w1(IN.carrying, 9)] += 3;
  b[w1(IN.bias, 9)] -= 3;
  // Hidden 2: turn to resources. Hidden 3: always "on".
  b[w1(IN.resAngle, 2)] += 2;
  b[w1(IN.bias, 3)] += 1.5;
  // Hidden 4: "I have lots of energy". Hidden 5: "my hands are empty". Hidden 6: "a stranger is close".
  b[w1(IN.energy, 4)] += 4;
  b[w1(IN.bias, 4)] -= 2.6;
  b[w1(IN.carrying, 5)] -= 4;
  b[w1(IN.bias, 5)] += 2;
  b[w1(IN.otherNear, 6)] += 3;
  b[w1(IN.otherAlly, 6)] -= 3;
  b[w1(IN.bias, 6)] -= 1.5;

  b[w2(0, OUT.turn)] += 0.7;
  b[w2(8, OUT.turn)] -= 0.7;
  b[w2(1, OUT.turn)] += 0.8;
  b[w2(9, OUT.turn)] -= 0.8;
  b[w2(2, OUT.turn)] += 0.4;
  b[w2(3, OUT.move)] += 0.9;
  b[w2(3, OUT.eat)] += 2;
  b[w2(4, OUT.reproduce)] += 2.5;
  b[w2(5, OUT.pickup)] += 1.5;
  b[w2(6, OUT.attack)] += 0.8;
  b[w2(N_HID, OUT.attack)] -= 0.3;
  b[w2(N_HID, OUT.reproduce)] -= 0.4;
}

/** Copies a parent brain into a child slot with small random changes. */
export function mutateBrain(brain: Float32Array, parentOffset: number, childOffset: number, rng: Rng, scale: number): void {
  for (let i = 0; i < BRAIN_SIZE; i++) {
    let value = brain[parentOffset + i];
    const roll = rng.next();
    if (roll < 0.004 * scale) {
      value = rng.gauss() * 0.5;
    } else if (roll < 0.1 * scale) {
      value += rng.gauss() * 0.25;
    }
    brain[childOffset + i] = value < -6 ? -6 : value > 6 ? 6 : value;
  }
}

/** A fast tanh: almost the same curve as Math.tanh, but cheaper. */
export function fastTanh(x: number): number {
  if (x <= -3) {
    return -1;
  }
  if (x >= 3) {
    return 1;
  }
  const x2 = x * x;
  return (x * (27 + x2)) / (27 + 9 * x2);
}

/**
 * Runs the brain once. Reads N_IN numbers from `inputs`, writes N_OUT numbers (from -1 to 1) to `outputs`.
 * `hidden` gets the hidden layer values, so the brain viewer can show which neurons are active.
 */
export function think(brain: Float32Array, offset: number, inputs: Float32Array, hidden: Float32Array, outputs: Float32Array): void {
  for (let h = 0; h < N_HID; h++) {
    let sum = 0;
    for (let i = 0; i < N_IN; i++) {
      sum += inputs[i] * brain[offset + i * N_HID + h];
    }
    hidden[h] = fastTanh(sum);
  }
  const l2 = offset + W1_SIZE;
  for (let o = 0; o < N_OUT; o++) {
    let sum = brain[l2 + N_HID * N_OUT + o];
    for (let h = 0; h < N_HID; h++) {
      sum += hidden[h] * brain[l2 + h * N_OUT + o];
    }
    outputs[o] = fastTanh(sum);
  }
}
