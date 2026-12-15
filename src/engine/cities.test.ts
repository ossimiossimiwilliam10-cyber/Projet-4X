import { describe, expect, it } from 'vitest';
import type { GameState } from './contract';
import { applyCommand } from './commands';
import { citiesAwaitingOrders, newCityFields, tileYield } from './cities';
import { engine } from './index';
import { deserialize, serialize } from './save';
import { makeState } from './test-utils';

function withCity(state: GameState, tile: number, owner = 0): GameState {
  return { ...state, cities: [...state.cities, { id: state.cities.length + 1, owner, name: 'Essai', tile, founded: 1, ...newCityFields() }] };
}

describe('tile yields (F2 tables)', () => {
  it('reads the ground, then what grows, the relief and the improvement', () => {
    const state = makeState();
    const tiles = state.map.tiles;
    const set = (index: number, change: Partial<(typeof tiles)[number]>) => Object.assign(tiles[index] as object, change);
    set(0, {});
    set(1, { terrain: 'plains', relief: 'hills' });
    set(2, { vegetation: 'forest', relief: 'hills' });
    set(3, { improvement: 'farm' });
    set(4, { relief: 'mountains' });
    set(5, { terrain: 'coast' });
    expect(tileYield(state, 0)).toEqual({ food: 2, production: 0 });
    expect(tileYield(state, 1)).toEqual({ food: 1, production: 2 });
    expect(tileYield(state, 2)).toEqual({ food: 1, production: 3 });
    expect(tileYield(state, 3)).toEqual({ food: 3, production: 0 });
    expect(tileYield(state, 4)).toEqual({ food: 0, production: 0 });
    expect(tileYield(state, 5)).toEqual({ food: 2, production: 0 });
  });

  it('gives a city its own tile at least 2 food and 1 production, then 1 production more', () => {
    const state = makeState();
    Object.assign(state.map.tiles[10] as object, { terrain: 'desert' });
    Object.assign(state.map.tiles[12] as object, { terrain: 'plains', relief: 'hills' });
    expect(tileYield(withCity(state, 10), 10)).toEqual({ food: 2, production: 2 });
    expect(tileYield(withCity(state, 11), 11)).toEqual({ food: 2, production: 2 });
    expect(tileYield(withCity(state, 12), 12)).toEqual({ food: 2, production: 3 });
    expect(tileYield(state, 12)).toEqual({ food: 1, production: 2 });
  });
});

describe('city orders (F2)', () => {
  it('sets what a city makes and how it works its tiles, for its owner only', () => {
    const state = withCity(withCity(makeState(), 20), 40, 1);
    expect(citiesAwaitingOrders(state, 0)).toEqual([1]);

    const making = applyCommand(state, 0, { type: 'SetProduction', cityId: 1, item: { kind: 'unit', unitType: 'workers' } });
    expect(making.ok).toBe(true);
    if (!making.ok) return;
    expect(making.state.cities[0]?.producing).toEqual({ kind: 'unit', unitType: 'workers' });
    expect(citiesAwaitingOrders(making.state, 0)).toEqual([]);

    const focused = applyCommand(making.state, 0, { type: 'SetCityFocus', cityId: 1, focus: 'food' });
    expect(focused.ok && focused.state.cities[0]?.focus).toBe('food');

    expect(applyCommand(state, 0, { type: 'SetCityFocus', cityId: 9, focus: 'food' })).toEqual({ ok: false, reason: 'UnknownCity' });
    expect(applyCommand(state, 0, { type: 'SetProduction', cityId: 2, item: null })).toEqual({ ok: false, reason: 'NotYourCity' });
    const built = { ...state, cities: state.cities.map((city) => (city.id === 1 ? { ...city, buildings: ['granary' as const] } : city)) };
    expect(applyCommand(built, 0, { type: 'SetProduction', cityId: 1, item: { kind: 'building', building: 'granary' } }))
      .toEqual({ ok: false, reason: 'CannotProduce' });
  });
});

describe('saved games of F1', () => {
  it('load again, upgraded to the F2 format', () => {
    const current = engine.newGame({ seed: 12, mapSize: 'small', opponents: 1 });
    const founded = engine.applyCommand(current, 0, { type: 'FoundCity', unitId: 1 });
    if (!founded.ok) throw new Error('The fixture city could not be founded');
    const oldFormat = JSON.parse(serialize(founded.state)) as Record<string, unknown> & { map: { tiles: Record<string, unknown>[] }; units: Record<string, unknown>[]; cities: Record<string, unknown>[] };
    oldFormat.version = 1;
    for (const tile of oldFormat.map.tiles) delete tile.improvement;
    for (const unit of oldFormat.units) delete unit.work;
    for (const city of oldFormat.cities) {
      for (const field of Object.keys(newCityFields())) delete city[field];
    }
    const loaded = deserialize(JSON.stringify(oldFormat));
    expect(loaded).toEqual({ ok: true, state: founded.state });
    expect(deserialize(JSON.stringify({ ...oldFormat, version: 7 }))).toEqual({ ok: false, reason: 'WrongVersion', found: 7, expected: 2 });
  });
});
