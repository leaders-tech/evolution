/*
This file makes a small seeded random number generator, so the same seed gives the same world.
Edit this file only if you need another kind of random number (for example a new distribution).
Do not copy this file. Import `Rng` everywhere the simulation needs randomness instead of Math.random.
*/

export class Rng {
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  /** Returns a number in [0, 1). This is the "mulberry32" generator: tiny and fast. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(maxExclusive: number): number {
    return Math.floor(this.next() * maxExclusive);
  }

  /** Bell-shaped random number around 0 (roughly from -3 to 3). */
  gauss(): number {
    return (this.next() + this.next() + this.next() + this.next() - 2) * 1.7320508;
  }
}
