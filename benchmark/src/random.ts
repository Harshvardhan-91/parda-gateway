export type Random = () => number;

/** Random numbers that repeat for the same seed (mulberry32), so every run is the same exam. */
export function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function pick<T>(random: Random, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)]!;
}

/** A string of random characters taken from `characters`. */
export function randomText(random: Random, characters: string, length: number): string {
  return Array.from({ length }, () => pick(random, [...characters])).join("");
}
