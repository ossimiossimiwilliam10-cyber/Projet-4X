import type { GameState, LoadResult } from './contract';
import { SAVE_VERSION } from './state';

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
    && (tile.owner === null || isFiniteNumber(tile.owner)))) return false;
  if (!value.players.every((player) => isRecord(player) && isFiniteNumber(player.id)
    && (player.kind === 'human' || player.kind === 'ai') && typeof player.people === 'string'
    && typeof player.peopleName === 'string' && Array.isArray(player.visibility)
    && player.visibility.length === tiles.length && player.visibility.every((level) => level === 0 || level === 1 || level === 2)
    && isFiniteNumber(player.citiesFounded))) return false;
  if (!value.units.every((unit) => isRecord(unit) && isFiniteNumber(unit.id) && isFiniteNumber(unit.owner)
    && isFiniteNumber(unit.tile) && isFiniteNumber(unit.movesLeft) && (unit.type === 'settlers' || unit.type === 'scout' || unit.type === 'militia')
    && (unit.destination === null || isFiniteNumber(unit.destination)) && typeof unit.skipped === 'boolean')) return false;
  if (!value.cities.every((city) => isRecord(city) && isFiniteNumber(city.id) && isFiniteNumber(city.owner)
    && typeof city.name === 'string' && isFiniteNumber(city.tile) && isFiniteNumber(city.founded))) return false;
  return true;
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
  if (isRecord(parsed) && typeof parsed.version === 'number' && parsed.version !== SAVE_VERSION) {
    return { ok: false, reason: 'WrongVersion', found: parsed.version, expected: SAVE_VERSION };
  }
  return isGameState(parsed) ? { ok: true, state: parsed } : { ok: false, reason: 'Unreadable' };
}
