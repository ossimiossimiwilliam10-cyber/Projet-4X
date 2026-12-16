/**
 * Counter-based randomness for the life (F3 onward).
 *
 * A draw depends only on its inputs: the game's seed, the day, whose draw it is (a person's id, a
 * city's id) and a salt naming what is drawn (src/engine/salts.ts). Nothing is carried from one
 * draw to the next, so the order in which people are processed never changes the game, and the
 * work can later be split across threads without changing a single result.
 *
 * Every input must be an integer (negative allowed: people born before day 0). Two draws with the
 * same four inputs give the same value: give each kind of draw its own salt.
 */

function mix(value: number): number {
  let h = value | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A number in [0, 1) that depends only on its four inputs. */
export function draw(seed: number, day: number, id: number, salt: number): number {
  let h = mix(seed ^ 0x9e3779b9);
  h = mix(h ^ Math.imul(day, 0x85ebca6b));
  h = mix(h ^ Math.imul(id, 0xc2b2ae35));
  h = mix(h ^ Math.imul(salt, 0x27d4eb2f));
  return h / 4294967296;
}

/** True with probability `chance` (0 never, 1 always). */
export function happens(chance: number, seed: number, day: number, id: number, salt: number): boolean {
  return draw(seed, day, id, salt) < chance;
}

/** An integer from `min` to `max`, both included. */
export function drawInt(min: number, max: number, seed: number, day: number, id: number, salt: number): number {
  return min + Math.floor(draw(seed, day, id, salt) * (max - min + 1));
}

/**
 * A standard normal draw (mean 0, deviation 1), by Box-Muller. It uses the salts `salt` and
 * `salt + 1`: leave the next salt free.
 */
export function drawNormal(seed: number, day: number, id: number, salt: number): number {
  const u = 1 - draw(seed, day, id, salt); // (0, 1]: the logarithm stays finite
  const v = draw(seed, day, id, salt + 1);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
