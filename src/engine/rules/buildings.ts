import type { Building, BuildingInfo } from '../contract';

// The buildings of F2. First values, to be tuned by playing.
export const BUILDING_RULES: Readonly<Record<Building, BuildingInfo>> = {
  granary: { cost: 40, yieldBonus: { food: 2, production: 0 } },
  workshop: { cost: 50, yieldBonus: { food: 0, production: 2 } },
};

export function buildingInfo(building: Building): BuildingInfo {
  const rule = BUILDING_RULES[building];
  return { cost: rule.cost, yieldBonus: { ...rule.yieldBonus } };
}
