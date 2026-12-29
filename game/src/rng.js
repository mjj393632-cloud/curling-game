// Small seeded random generator (mulberry32) so screenshot setups and the
// AI's execution error are reproducible from a seed, never from the clock.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roughly bell-shaped error in [-1, 1] from three uniform draws.
export function bellError(rng) {
  return (rng() + rng() + rng()) / 1.5 - 1;
}
