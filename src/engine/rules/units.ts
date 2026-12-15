import type { UnitType, UnitTypeInfo } from '../contract';

export const UNIT_RULES: Readonly<Record<UnitType, UnitTypeInfo>> = {
  settlers: { moves: 2, sight: 2, foundsCity: true },
  scout: { moves: 3, sight: 3, foundsCity: false },
  militia: { moves: 2, sight: 2, foundsCity: false },
};

export function unitTypeInfo(type: UnitType): UnitTypeInfo {
  return { ...UNIT_RULES[type] };
}
