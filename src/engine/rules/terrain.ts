import type { Relief, Terrain, Vegetation } from '../contract';

export interface TerrainRule {
  readonly moveCost: number;
  readonly passable: boolean;
  readonly blocksSight: boolean;
}

export const TERRAIN_RULES: Readonly<Record<Terrain, TerrainRule>> = {
  ocean: { moveCost: Number.POSITIVE_INFINITY, passable: false, blocksSight: false },
  coast: { moveCost: Number.POSITIVE_INFINITY, passable: false, blocksSight: false },
  grassland: { moveCost: 1, passable: true, blocksSight: false },
  plains: { moveCost: 1, passable: true, blocksSight: false },
  desert: { moveCost: 1, passable: true, blocksSight: false },
  tundra: { moveCost: 1, passable: true, blocksSight: false },
  snow: { moveCost: 1, passable: true, blocksSight: false },
};

export const RELIEF_RULES: Readonly<Record<Relief, TerrainRule>> = {
  flat: { moveCost: 0, passable: true, blocksSight: false },
  hills: { moveCost: 1, passable: true, blocksSight: false },
  mountains: { moveCost: Number.POSITIVE_INFINITY, passable: false, blocksSight: true },
};

export const VEGETATION_RULES: Readonly<Record<Vegetation, TerrainRule>> = {
  none: { moveCost: 0, passable: true, blocksSight: false },
  forest: { moveCost: 1, passable: true, blocksSight: true },
  jungle: { moveCost: 1, passable: true, blocksSight: true },
  marsh: { moveCost: 1, passable: true, blocksSight: false },
};

export function tileMoveCost(terrain: Terrain, relief: Relief, vegetation: Vegetation): number {
  const ground = TERRAIN_RULES[terrain];
  const height = RELIEF_RULES[relief];
  const growth = VEGETATION_RULES[vegetation];
  if (!ground.passable || !height.passable || !growth.passable) return Number.POSITIVE_INFINITY;
  return ground.moveCost + height.moveCost + growth.moveCost;
}

export function tileBlocksSight(relief: Relief, vegetation: Vegetation): boolean {
  return RELIEF_RULES[relief].blocksSight || VEGETATION_RULES[vegetation].blocksSight;
}
