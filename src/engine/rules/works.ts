import type { Improvement, Relief, Terrain, Vegetation } from '../contract';

// What workers can do (F2). First values, to be tuned by playing.

export interface ImprovementRule {
  /** Turns of work to build it. */
  readonly turns: number;
  /** The grounds it can be built on. */
  readonly terrains: readonly Terrain[];
  /** The reliefs it can be built on. */
  readonly reliefs: readonly Relief[];
}

/** Improvements need bare ground: the workers clear the forest, jungle or marsh first. */
export const IMPROVEMENT_RULES: Readonly<Record<Improvement, ImprovementRule>> = {
  farm: { turns: 5, terrains: ['grassland', 'plains', 'desert', 'tundra'], reliefs: ['flat', 'hills'] },
  mine: { turns: 6, terrains: ['grassland', 'plains', 'desert', 'tundra', 'snow'], reliefs: ['hills'] },
};

/** Turns of work to clear each kind of vegetation. */
export const CLEARING_TURNS: Readonly<Record<Exclude<Vegetation, 'none'>, number>> = {
  forest: 4,
  jungle: 6,
  marsh: 5,
};
