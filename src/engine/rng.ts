/**
 * Deterministic randomness for the engine (mulberry32).
 *
 * The whole generator state is one unsigned 32-bit integer, stored in the game state:
 * same seed + same commands = same game, and a saved game continues the same sequence.
 * Every function is pure: the state goes in, the next state comes out.
 */
export type RngState = number;

/** Builds a generator state from any integer seed. */
export function createRng(seed: number): RngState {
  return seed >>> 0;
}

/** Returns a float in [0, 1) and the next state. */
export function nextFloat(state: RngState): [value: number, next: RngState] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** Returns an integer in [min, maxExclusive) and the next state. */
export function nextInt(state: RngState, min: number, maxExclusive: number): [value: number, next: RngState] {
  if (!(maxExclusive > min)) throw new RangeError(`Empty range [${min}, ${maxExclusive})`);
  const [value, next] = nextFloat(state);
  return [min + Math.floor(value * (maxExclusive - min)), next];
}

/** Picks one element of a non-empty array and returns the next state. */
export function pick<T>(state: RngState, items: readonly T[]): [item: T, next: RngState] {
  const [index, next] = nextInt(state, 0, items.length);
  const item = items[index];
  if (item === undefined) throw new RangeError('Cannot pick from an empty array');
  return [item, next];
}
