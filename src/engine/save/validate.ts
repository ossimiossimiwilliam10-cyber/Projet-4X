import type { GameState } from '../contract';
import { isCap, isEventKind } from '../life/kinds';

const IMPROVEMENTS: readonly unknown[] = ['farm', 'mine'];
const WORKS: readonly unknown[] = ['farm', 'mine', 'clear'];
const UNIT_TYPES: readonly unknown[] = ['settlers', 'scout', 'militia', 'workers'];
const BUILDINGS: readonly unknown[] = ['granary', 'workshop'];
const FOCUSES: readonly unknown[] = ['balanced', 'food', 'production'];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isIntegerNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isPlayerId(value: unknown, playerCount: number): value is number {
  return isIntegerNumber(value) && value >= 0 && value < playerCount;
}

function isTileIndex(value: unknown, tileCount: number): value is number {
  return isIntegerNumber(value) && value >= 0 && value < tileCount;
}

function isProductionItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.kind === 'unit') return UNIT_TYPES.includes(value.unitType);
  return value.kind === 'building' && BUILDINGS.includes(value.building);
}

/**
 * Is this plain data a playable F2 game? Everything the game needs to keep running is checked
 * here, so a save that would break a running game is refused as `Unreadable`: every unit and
 * city on a tile of the map, unique ids, owners that exist, and `nextUnitId`/`nextCityId`
 * above every id in place.
 */
export function isGameState(value: unknown): value is GameState {
  if (
    !isRecord(value)
    || !isRecord(value.map)
    || !Array.isArray(value.map.tiles)
    || !Array.isArray(value.players)
    || !Array.isArray(value.units)
    || !Array.isArray(value.cities)
  ) return false;

  const map = value.map;
  const tiles = map.tiles as unknown[];
  const players = value.players as unknown[];
  if (
    !isFiniteNumber(value.version)
    || !isFiniteNumber(value.seed)
    || !isFiniteNumber(value.rng)
    || !isFiniteNumber(value.turn)
    || !isIntegerNumber(value.nextUnitId)
    || !isIntegerNumber(value.nextCityId)
  ) return false;
  if (
    !isFiniteNumber(map.width)
    || !isFiniteNumber(map.height)
    || map.width <= 0
    || map.height <= 0
    || tiles.length !== map.width * map.height
  ) return false;
  if (players.length < 1) return false;
  if (!isPlayerId(value.currentPlayer, players.length)) return false;

  const tileCount = tiles.length;
  if (!tiles.every((tile) => isRecord(tile)
    && typeof tile.terrain === 'string'
    && typeof tile.relief === 'string'
    && typeof tile.vegetation === 'string'
    && (tile.owner === null || isPlayerId(tile.owner, players.length))
    && (tile.improvement === null || IMPROVEMENTS.includes(tile.improvement)))) return false;

  if (!players.every((player) => isRecord(player)
    && isIntegerNumber(player.id)
    && (player.kind === 'human' || player.kind === 'ai')
    && typeof player.people === 'string'
    && typeof player.peopleName === 'string'
    && Array.isArray(player.visibility)
    && player.visibility.length === tileCount
    && player.visibility.every((level) => level === 0 || level === 1 || level === 2)
    && isFiniteNumber(player.citiesFounded))) return false;

  if (!value.units.every((unit) => isRecord(unit)
    && isIntegerNumber(unit.id)
    && isPlayerId(unit.owner, players.length)
    && isTileIndex(unit.tile, tileCount)
    && isFiniteNumber(unit.movesLeft)
    && UNIT_TYPES.includes(unit.type)
    && (unit.destination === null || isTileIndex(unit.destination, tileCount))
    && typeof unit.skipped === 'boolean'
    && (unit.work === null || (isRecord(unit.work)
      && WORKS.includes(unit.work.work)
      && isFiniteNumber(unit.work.turnsLeft))))) return false;

  if (!value.cities.every((city) => isRecord(city)
    && isIntegerNumber(city.id)
    && isPlayerId(city.owner, players.length)
    && typeof city.name === 'string'
    && isTileIndex(city.tile, tileCount)
    && isFiniteNumber(city.founded)
    && isFiniteNumber(city.population)
    && isFiniteNumber(city.foodStored)
    && isFiniteNumber(city.productionStored)
    && isFiniteNumber(city.borderProgress)
    && FOCUSES.includes(city.focus)
    && Array.isArray(city.buildings)
    && city.buildings.every((building) => BUILDINGS.includes(building))
    && (city.producing === null || isProductionItem(city.producing)))) return false;

  // The life (format 3). The skeleton checks the slices are there; the persons and the chronicle
  // in depth are DeepSeek's (F3).
  if (!isRecord(value.time) || !isIntegerNumber(value.time.day)) return false;
  if (!Array.isArray(value.persons) || !Array.isArray(value.chronicle)) return false;
  if (!isIntegerNumber(value.nextPersonId) || value.nextPersonId < 1) return false;
  const life = value.life;
  if (
    !isRecord(life)
    || !(life.characterId === null || isIntegerNumber(life.characterId))
    || !(life.heirId === null || isIntegerNumber(life.heirId))
    || !isCap(life.cap)
    || !Array.isArray(life.stops)
    || !life.stops.every(isEventKind)
  ) return false;

  // Unique ids, and the next ids above every id in place.
  if (hasDuplicate(value.units.map((unit) => unit.id as number))) return false;
  if (hasDuplicate(value.cities.map((city) => city.id as number))) return false;
  const maxUnitId = value.units.reduce((max, unit) => Math.max(max, unit.id as number), 0);
  const maxCityId = value.cities.reduce((max, city) => Math.max(max, city.id as number), 0);
  if (value.nextUnitId <= maxUnitId || value.nextCityId <= maxCityId) return false;

  return true;
}

function hasDuplicate(ids: readonly number[]): boolean {
  const seen = new Set<number>();
  for (const id of ids) {
    if (seen.has(id)) return true;
    seen.add(id);
  }
  return false;
}
