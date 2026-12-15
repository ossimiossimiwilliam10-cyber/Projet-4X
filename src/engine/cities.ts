/**
 * Cities that live (F2): what tiles yield, and the cities' reports.
 *
 * F2 SKELETON, written by Claude with the F2 contract so that everything compiles and the F1 game
 * still plays. `newCityFields`, `tileYield` and `citiesAwaitingOrders` are the real rules. The three
 * functions marked "placeholder" answer nothing yet: Codex writes them (and the turn of a city:
 * growth, production, territory), following equipe/CONSIGNE_F2_codex_2026-12-15.md.
 */
import type { City, CityId, CityReport, GameState, PlayerId, ProductionOption, TileIndex, WorkOption, Yield } from './contract';
import { CITY_TILE, landYield } from './rules/yields';

/** A city just founded, besides who founded it, where and when. */
export function newCityFields(): Pick<City, 'population' | 'foodStored' | 'productionStored' | 'producing' | 'buildings' | 'focus' | 'borderProgress'> {
  return { population: 1, foodStored: 0, productionStored: 0, producing: null, buildings: [], focus: 'balanced', borderProgress: 0 };
}

export function tileYield(state: GameState, tile: TileIndex): Yield {
  const ground = state.map.tiles[tile];
  if (ground === undefined) return { food: 0, production: 0 };
  const base = landYield(ground);
  if (!state.cities.some((city) => city.tile === tile)) return base;
  return {
    food: Math.max(base.food, CITY_TILE.minimum.food) + CITY_TILE.bonus.food,
    production: Math.max(base.production, CITY_TILE.minimum.production) + CITY_TILE.bonus.production,
  };
}

export function citiesAwaitingOrders(state: GameState, playerId: PlayerId): CityId[] {
  return state.cities.filter((city) => city.owner === playerId && city.producing === null).map((city) => city.id);
}

/** Placeholder (F2 skeleton): Codex writes it. */
export function cityReport(): CityReport | null {
  return null;
}

/** Placeholder (F2 skeleton): Codex writes it. */
export function productionOptions(): ProductionOption[] {
  return [];
}

/** Placeholder (F2 skeleton): Codex writes it. */
export function workOptions(): WorkOption[] {
  return [];
}
