// The numbers of city life (F2). First values, to be tuned by playing.
export const CITY_RULES = {
  /** Food each inhabitant eats per turn. */
  foodPerInhabitant: 2,
  /** Food for the next inhabitant: `base + perInhabitant × (population - 1)`. */
  growth: { base: 15, perInhabitant: 6 },
  /** A city works, and claims, tiles up to this distance from it. */
  radius: 2,
  /** Border progress each turn: `perTurn + perInhabitant × population`. */
  borderGain: { perTurn: 1, perInhabitant: 1 },
  /** Progress for each tile claimed after the first ring, `n` from 0: `base + perTile × n`. */
  borderCost: { base: 8, perTile: 4 },
} as const;
