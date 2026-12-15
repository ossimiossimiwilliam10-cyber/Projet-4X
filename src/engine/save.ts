import type { GameState, LoadResult } from './contract';
import { SAVE_VERSION } from './state';
import { newCityFields } from './cities';

const IMPROVEMENTS: readonly unknown[] = ['farm', 'mine'];
const WORKS: readonly unknown[] = ['farm', 'mine', 'clear'];
const UNIT_TYPES: readonly unknown[] = ['settlers', 'scout', 'militia', 'workers'];
const BUILDINGS: readonly unknown[] = ['granary', 'workshop'];
const FOCUSES: readonly unknown[] = ['balanced', 'food', 'production'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value) || !isRecord(value.map) || !Array.isArray(value.map.tiles) || !Array.isArray(value.players)
    || !Array.isArray(value.units) || !Array.isArray(value.cities)) return false;
  const map = value.map;
  const tiles = map.tiles as unknown[];
  if (!isFiniteNumber(value.version) || !isFiniteNumber(value.seed) || !isFiniteNumber(value.rng)
    || !isFiniteNumber(value.turn) || !isFiniteNumber(value.currentPlayer)
    || !isFiniteNumber(value.nextUnitId) || !isFiniteNumber(value.nextCityId)) return false;
  if (!isFiniteNumber(map.width) || !isFiniteNumber(map.height)
    || map.width <= 0 || map.height <= 0 || tiles.length !== map.width * map.height) return false;
  if (!tiles.every((tile) => isRecord(tile) && typeof tile.terrain === 'string'
    && typeof tile.relief === 'string' && typeof tile.vegetation === 'string'
    && (tile.owner === null || isFiniteNumber(tile.owner))
    && (tile.improvement === null || IMPROVEMENTS.includes(tile.improvement)))) return false;
  if (!value.players.every((player) => isRecord(player) && isFiniteNumber(player.id)
    && (player.kind === 'human' || player.kind === 'ai') && typeof player.people === 'string'
    && typeof player.peopleName === 'string' && Array.isArray(player.visibility)
    && player.visibility.length === tiles.length && player.visibility.every((level) => level === 0 || level === 1 || level === 2)
    && isFiniteNumber(player.citiesFounded))) return false;
  if (!value.units.every((unit) => isRecord(unit) && isFiniteNumber(unit.id) && isFiniteNumber(unit.owner)
    && isFiniteNumber(unit.tile) && isFiniteNumber(unit.movesLeft) && UNIT_TYPES.includes(unit.type)
    && (unit.destination === null || isFiniteNumber(unit.destination)) && typeof unit.skipped === 'boolean'
    && (unit.work === null || (isRecord(unit.work) && WORKS.includes(unit.work.work) && isFiniteNumber(unit.work.turnsLeft))))) return false;
  if (!value.cities.every((city) => isRecord(city) && isFiniteNumber(city.id) && isFiniteNumber(city.owner)
    && typeof city.name === 'string' && isFiniteNumber(city.tile) && isFiniteNumber(city.founded)
    && isFiniteNumber(city.population) && isFiniteNumber(city.foodStored) && isFiniteNumber(city.productionStored)
    && isFiniteNumber(city.borderProgress) && FOCUSES.includes(city.focus)
    && Array.isArray(city.buildings) && city.buildings.every((building) => BUILDINGS.includes(building))
    && (city.producing === null || isProductionItem(city.producing)))) return false;
  return true;
}

function isProductionItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.kind === 'unit') return UNIT_TYPES.includes(value.unitType);
  return value.kind === 'building' && BUILDINGS.includes(value.building);
}

/** A game saved in F1 (version 1): tiles without improvements, units without work, cities just founded. */
function upgradeFromVersion1(value: Record<string, unknown>): Record<string, unknown> {
  const withDefaults = (list: unknown, defaults: () => Record<string, unknown>) =>
    Array.isArray(list) ? list.map((item: unknown) => (isRecord(item) ? { ...defaults(), ...item } : item)) : list;
  const map = isRecord(value.map) ? { ...value.map, tiles: withDefaults(value.map.tiles, () => ({ improvement: null })) } : value.map;
  return {
    ...value,
    version: 2,
    map,
    units: withDefaults(value.units, () => ({ work: null })),
    cities: withDefaults(value.cities, () => ({ ...newCityFields() })),
  };
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

export function deserialize(text: string): LoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, reason: 'Unreadable' };
  }
  if (isRecord(parsed) && parsed.version === 1) parsed = upgradeFromVersion1(parsed);
  if (isRecord(parsed) && typeof parsed.version === 'number' && parsed.version !== SAVE_VERSION) {
    return { ok: false, reason: 'WrongVersion', found: parsed.version, expected: SAVE_VERSION };
  }
  return isGameState(parsed) ? { ok: true, state: parsed } : { ok: false, reason: 'Unreadable' };
}
