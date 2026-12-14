// Seeded random number generators. The simulation never calls Math.random:
// every random choice (crash spin, rival skill) comes from one of these, so a
// race replays exactly from its seed.

/** Returns a number in [0, 1). */
export type Rng = () => number;

/**
 * mulberry32: a small, fast 32-bit generator with good statistical quality.
 * The same seed always gives the same sequence on every platform.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Derives an independent seed for one stream (for example one car's crashes)
 * from a race seed, so streams don't shift each other when one draws more.
 */
export function deriveSeed(seed: number, stream: number): number {
  let h = (seed ^ Math.imul(stream + 1, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Park-Miller "minimal standard" generator, exactly as the original demo used
 * it to place scenery. Kept so trees, bales and fans land in the same places.
 * Returns numbers in (0, 1).
 */
export function createParkMillerRng(seed: number): Rng {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
