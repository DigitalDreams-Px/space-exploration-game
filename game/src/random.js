// Seeded randomness for Starlight Survey: one mulberry32 stream per world, so the
// same seed always builds the same sector and the same screenshots.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a stream. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max) from a stream. */
export function randFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from an array with a stream. */
export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
