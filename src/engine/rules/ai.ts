export const AI_RULES = {
  /** The AI keeps making settlers until it has this many cities (3 left the maps empty). */
  settlerCityTarget: 6,
  /** A settler may plan a known route up to this many turns long. */
  settlerMaxTurns: 5,
  /** Number of high-quality known sites checked with pathfinding per settler order. */
  settlerSiteCandidates: 24,
  /** Search radius in tiles before checking a settler site. */
  settlerSearchDistance: 12,
  /** A city site should have at least this much known land yield in its radius-two area. */
  minimumSiteYield: 8,
  /** Workers to aim for per city. */
  workersPerCity: 0.5,
  /** Nearest worked tiles a worker checks with pathfinding before choosing where to work. */
  workerTargetCandidates: 8,
  /** The AI keeps one militia per city. */
  militiaPerCity: 1,
  /** Nearest known frontier tiles checked for long exploration routes. */
  scoutFrontierCandidates: 32,
  /** Relative weights for a city's surrounding known land when choosing a settlement site. */
  siteYieldWeights: { food: 1, production: 1 },
} as const;
