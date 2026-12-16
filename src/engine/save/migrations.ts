import { newCityFields } from '../cities';
import { emptyLife } from '../life/empty';
import { isRecord } from './validate';

/**
 * One step of the migration chain: from format N to format N + 1.
 *
 * The chain must stay contiguous from 1 to SAVE_VERSION: `deserialize` walks it step by step
 * and refuses a save it cannot bring forward (or one newer than the game, with `WrongVersion`).
 * Adding a format means appending one entry here after raising SAVE_VERSION — never rewriting
 * an older step, or old saves would no longer load.
 */
export interface Migration {
  readonly from: number;
  readonly to: number;
  /** Turns a valid save of format `from` into a valid save of format `to`. */
  migrate(value: Record<string, unknown>): Record<string, unknown>;
}

/**
 * A game saved in F1 (format 1): tiles without improvements, units without work,
 * cities just founded. F2 completes them with the new default fields.
 */
function upgradeFromVersion1(value: Record<string, unknown>): Record<string, unknown> {
  const withDefaults = (list: unknown, defaults: () => Record<string, unknown>) =>
    Array.isArray(list)
      ? list.map((item: unknown) => (isRecord(item) ? { ...defaults(), ...item } : item))
      : list;
  const map = isRecord(value.map)
    ? { ...value.map, tiles: withDefaults(value.map.tiles, () => ({ improvement: null })) }
    : value.map;
  return {
    ...value,
    version: 2,
    map,
    units: withDefaults(value.units, () => ({ work: null })),
    cities: withDefaults(value.cities, () => ({ ...newCityFields() })),
  };
}

/**
 * A world saved in F1 or F2 (format 2): it gains the slices of a life, empty. Such a world has no
 * character yet: `deserialize` gives it its life when it loads (DeepSeek, F3).
 */
function upgradeFromVersion2(value: Record<string, unknown>): Record<string, unknown> {
  return { ...emptyLife(), ...value, version: 3 };
}

/** Every known step, from the oldest format up to the current one. */
export const MIGRATIONS: readonly Migration[] = [
  { from: 1, to: 2, migrate: upgradeFromVersion1 },
  { from: 2, to: 3, migrate: upgradeFromVersion2 },
];
