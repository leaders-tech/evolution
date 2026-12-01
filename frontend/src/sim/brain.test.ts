/*
This file tests the creature brain: output range, starter instincts, and mutation.
Edit this file when brain.ts changes.
Copy a test pattern here when you add another brain rule.
*/

import { describe, expect, it } from "vitest";
import { BRAIN_SIZE, IN, N_HID, N_IN, N_OUT, OUT, fastTanh, mutateBrain, think, writeStarterBrain } from "./brain";
import { Rng } from "./rng";

function run(brain: Float32Array, set: (inputs: Float32Array) => void) {
  const inputs = new Float32Array(N_IN);
  inputs[IN.bias] = 1;
  set(inputs);
  const hidden = new Float32Array(N_HID);
  const outputs = new Float32Array(N_OUT);
  think(brain, 0, inputs, hidden, outputs);
  return outputs;
}

describe("brain", () => {
  it("fastTanh is close to Math.tanh", () => {
    for (let x = -5; x <= 5; x += 0.1) {
      expect(Math.abs(fastTanh(x) - Math.tanh(x))).toBeLessThan(0.03);
    }
  });

  it("outputs are always between -1 and 1", () => {
    const rng = new Rng(1);
    const brain = new Float32Array(BRAIN_SIZE).map(() => rng.gauss() * 5);
    const outputs = run(brain, (inputs) => inputs.fill(1));
    for (const value of outputs) {
      expect(Math.abs(value)).toBeLessThanOrEqual(1);
    }
  });

  it("starter brain turns toward food and goes home when carrying", () => {
    const brain = new Float32Array(BRAIN_SIZE);
    writeStarterBrain(brain, 0, new Rng(1), 0);
    const foodRight = run(brain, (i) => {
      i[IN.plantAngle] = 0.5;
      i[IN.plantNear] = 0.5;
    });
    const foodLeft = run(brain, (i) => {
      i[IN.plantAngle] = -0.5;
      i[IN.plantNear] = 0.5;
    });
    expect(foodRight[OUT.turn]).toBeGreaterThan(0.3);
    expect(foodLeft[OUT.turn]).toBeLessThan(-0.3);
    expect(foodRight[OUT.move]).toBeGreaterThan(0);
    expect(foodRight[OUT.eat]).toBeGreaterThan(0);

    const carryingHomeLeft = run(brain, (i) => {
      i[IN.carrying] = 1;
      i[IN.homeAngle] = -0.5;
      i[IN.plantAngle] = 0.5;
    });
    expect(carryingHomeLeft[OUT.turn]).toBeLessThan(0);
  });

  it("starter brain wants babies only with lots of energy", () => {
    const brain = new Float32Array(BRAIN_SIZE);
    writeStarterBrain(brain, 0, new Rng(1), 0);
    expect(run(brain, (i) => (i[IN.energy] = 0.2))[OUT.reproduce]).toBeLessThan(0);
    expect(run(brain, (i) => (i[IN.energy] = 0.95))[OUT.reproduce]).toBeGreaterThan(0);
  });

  it("mutation copies the parent with small changes and stays in limits", () => {
    const rng = new Rng(4);
    const brains = new Float32Array(BRAIN_SIZE * 2);
    writeStarterBrain(brains, 0, rng, 0.3);
    mutateBrain(brains, 0, BRAIN_SIZE, rng, 1);
    let changed = 0;
    for (let w = 0; w < BRAIN_SIZE; w++) {
      const diff = Math.abs(brains[w] - brains[BRAIN_SIZE + w]);
      if (diff > 0) {
        changed++;
      }
      expect(Math.abs(brains[BRAIN_SIZE + w])).toBeLessThanOrEqual(6);
    }
    expect(changed).toBeGreaterThan(5);
    expect(changed).toBeLessThan(BRAIN_SIZE / 3);
  });
});
