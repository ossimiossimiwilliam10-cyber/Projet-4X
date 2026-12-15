import type { Improvement, Relief, Terrain, Tile, Vegetation, Yield } from '../contract';

// What tiles give the cities that work them (F2). First values, to be tuned by playing: the numbers
// of the game live in tables (docs/vision.md, pillar 4).

/** What the ground gives, when nothing grows on it. */
export const TERRAIN_YIELD: Readonly<Record<Terrain, Yield>> = {
  ocean: { food: 1, production: 0 },
  coast: { food: 2, production: 0 },
  grassland: { food: 2, production: 0 },
  plains: { food: 1, production: 1 },
  desert: { food: 0, production: 0 },
  tundra: { food: 1, production: 0 },
  snow: { food: 0, production: 0 },
};

/** What grows on a tile replaces what its ground gives. */
export const VEGETATION_YIELD: Readonly<Record<Exclude<Vegetation, 'none'>, Yield>> = {
  forest: { food: 1, production: 2 },
  jungle: { food: 2, production: 0 },
  marsh: { food: 1, production: 0 },
};

/** What the relief adds. Mountains give nothing at all: nobody works them. */
export const RELIEF_YIELD_BONUS: Readonly<Record<Relief, Yield>> = {
  flat: { food: 0, production: 0 },
  hills: { food: 0, production: 1 },
  mountains: { food: 0, production: 0 },
};

/** What an improvement adds. */
export const IMPROVEMENT_YIELD_BONUS: Readonly<Record<Improvement, Yield>> = {
  farm: { food: 1, production: 0 },
  mine: { food: 0, production: 2 },
};

/**
 * A city's own tile gives at least `minimum`, then `bonus` on top: a city never starts hungry, and
 * its first inhabitant brings a surplus (a new city grows in 5 to 8 turns, not 15).
 */
export const CITY_TILE: Readonly<{ minimum: Yield; bonus: Yield }> = {
  minimum: { food: 2, production: 1 },
  bonus: { food: 1, production: 1 },
};

/** What a tile gives, its improvement counted, before the city rule. */
export function landYield(tile: Tile): Yield {
  if (tile.relief === 'mountains') return { food: 0, production: 0 };
  const base = tile.vegetation === 'none' ? TERRAIN_YIELD[tile.terrain] : VEGETATION_YIELD[tile.vegetation];
  const relief = RELIEF_YIELD_BONUS[tile.relief];
  const improvement = tile.improvement === null ? { food: 0, production: 0 } : IMPROVEMENT_YIELD_BONUS[tile.improvement];
  return {
    food: base.food + relief.food + improvement.food,
    production: base.production + relief.production + improvement.production,
  };
}
