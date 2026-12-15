import type { UnitType, UnitTypeInfo } from '../contract';

// Costs (F2) are first values, to be tuned by playing.
export const UNIT_RULES: Readonly<Record<UnitType, UnitTypeInfo>> = {
  settlers: { moves: 2, sight: 2, foundsCity: true, doesWork: false, cost: 35, populationCost: 1 },
  scout: { moves: 3, sight: 3, foundsCity: false, doesWork: false, cost: 15, populationCost: 0 },
  militia: { moves: 2, sight: 2, foundsCity: false, doesWork: false, cost: 20, populationCost: 0 },
  workers: { moves: 2, sight: 2, foundsCity: false, doesWork: true, cost: 25, populationCost: 0 },
};

export function unitTypeInfo(type: UnitType): UnitTypeInfo {
  return { ...UNIT_RULES[type] };
}
