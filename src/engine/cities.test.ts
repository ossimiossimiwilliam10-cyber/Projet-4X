import { describe, expect, it } from 'vitest';
import type { GameState } from './contract';
import { applyCommand, legalCommands, unitsAwaitingOrders } from './commands';
import { advanceCities, citiesAwaitingOrders, cityReport, newCityFields, productionOptions, tileYield, workOptions } from './cities';
import { engine } from './index';
import { deserialize, serialize } from './save';
import { SAVE_VERSION } from './state';
import { makeState } from './test-utils';
import { tilesInRange } from './hex';
import { CITY_RULES } from './rules/cities';
import { UNIT_RULES } from './rules/units';
import { CITY_TILE, IMPROVEMENT_YIELD_BONUS } from './rules/yields';

function withCity(state: GameState, tile: number, owner = 0): GameState {
  return { ...state, cities: [...state.cities, { id: state.cities.length + 1, owner, name: 'Essai', tile, founded: 1, ...newCityFields() }] };
}

function cityFixture(options: {
  readonly population?: number;
  readonly foodStored?: number;
  readonly productionStored?: number;
  readonly borderProgress?: number;
  readonly producing?: GameState['cities'][number]['producing'];
  readonly focus?: GameState['cities'][number]['focus'];
  readonly tile?: number;
} = {}): GameState {
  const state = makeState({ units: [] });
  const tile = options.tile ?? 3 * state.map.width + 3;
  const city = {
    id: 1,
    owner: 0,
    name: 'Essai',
    tile,
    founded: 1,
    ...newCityFields(),
    population: options.population ?? 1,
    foodStored: options.foodStored ?? 0,
    productionStored: options.productionStored ?? 0,
    borderProgress: options.borderProgress ?? 0,
    producing: options.producing ?? null,
    focus: options.focus ?? 'balanced',
  };
  state.cities = [city];
  const center = state.map.tiles[tile];
  if (center !== undefined) center.owner = 0;
  return state;
}

function owned(state: GameState, indices: readonly number[], owner = 0): void {
  for (const index of indices) {
    const tile = state.map.tiles[index];
    if (tile !== undefined) tile.owner = owner;
  }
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

  it('gives a city its own tile at least 2 food and 1 production, then 1 of each more', () => {
    const state = makeState();
    Object.assign(state.map.tiles[10] as object, { terrain: 'desert' });
    Object.assign(state.map.tiles[12] as object, { terrain: 'plains', relief: 'hills' });
    expect(tileYield(withCity(state, 10), 10)).toEqual({ food: 3, production: 2 });
    expect(tileYield(withCity(state, 11), 11)).toEqual({ food: 3, production: 2 });
    expect(tileYield(withCity(state, 12), 12)).toEqual({ food: 3, production: 3 });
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

describe('city reports and tile selection (F2)', () => {
  it('uses the city tile first, one extra tile per inhabitant, and the focus weights', () => {
    const balanced = cityFixture();
    const center = balanced.cities[0]?.tile ?? 0;
    const productionTile = center + 1;
    const foodTile = center - 8;
    owned(balanced, [productionTile, foodTile]);
    Object.assign(balanced.map.tiles[productionTile] as object, { terrain: 'plains', relief: 'hills' });
    Object.assign(balanced.map.tiles[foodTile] as object, { terrain: 'grassland', relief: 'flat' });
    expect(cityReport(balanced, 1)?.workedTiles).toEqual([center, productionTile]);

    const food = structuredClone(balanced);
    const foodCity = food.cities[0];
    if (foodCity === undefined) throw new Error('Missing fixture city');
    foodCity.focus = 'food';
    expect(cityReport(food, 1)?.workedTiles).toEqual([center, foodTile]);

    const production = structuredClone(balanced);
    const productionCity = production.cities[0];
    if (productionCity === undefined) throw new Error('Missing fixture city');
    productionCity.focus = 'production';
    expect(cityReport(production, 1)?.workedTiles).toEqual([center, productionTile]);
  });

  it('chooses enough food to avoid famine before following a production focus', () => {
    const state = cityFixture({ population: 2, focus: 'production' });
    const center = state.cities[0]?.tile ?? 0;
    const productionTile = center + 1;
    const foodTile = center - 8;
    owned(state, [productionTile, foodTile]);
    Object.assign(state.map.tiles[productionTile] as object, { terrain: 'plains', relief: 'hills' });
    Object.assign(state.map.tiles[foodTile] as object, { terrain: 'grassland' });
    const report = cityReport(state, 1);
    expect(report?.workedTiles).toEqual([center, foodTile, productionTile]);
    expect(report?.foodSurplus).toBeGreaterThanOrEqual(0);
  });

  it('lets the oldest city reserve a shared tile before the younger city', () => {
    const state = makeState({ units: [] });
    const olderTile = 3 * state.map.width + 2;
    const youngerTile = 3 * state.map.width + 6;
    const shared = 3 * state.map.width + 4;
    state.cities = [
      { id: 1, owner: 0, name: 'Ancienne', tile: olderTile, founded: 1, ...newCityFields() },
      { id: 2, owner: 0, name: 'Récente', tile: youngerTile, founded: 2, ...newCityFields() },
    ];
    owned(state, [olderTile, youngerTile, shared]);
    expect(cityReport(state, 1)?.workedTiles).toEqual([olderTile, shared]);
    expect(cityReport(state, 2)?.workedTiles).toEqual([youngerTile]);
  });

  it('reports the food and production that drive the next city tick', () => {
    const state = cityFixture({ productionStored: 8, producing: { kind: 'unit', unitType: 'workers' } });
    const center = state.cities[0]?.tile ?? 0;
    const nearby = center + 1;
    owned(state, [nearby]);
    // Expected values come from the tables, so tuning a number does not break this test.
    const food = tileYield(state, center).food + tileYield(state, nearby).food;
    const production = tileYield(state, center).production + tileYield(state, nearby).production;
    const surplus = food - CITY_RULES.foodPerInhabitant;
    const report = cityReport(state, 1);
    expect(report).toMatchObject({
      cityId: 1,
      workedTiles: [center, nearby],
      foodEaten: CITY_RULES.foodPerInhabitant,
      foodSurplus: surplus,
      foodToGrow: CITY_RULES.growth.base,
      turnsToGrow: Math.ceil(CITY_RULES.growth.base / surplus),
      productionCost: UNIT_RULES.workers.cost,
      turnsToComplete: Math.ceil((UNIT_RULES.workers.cost - 8) / production),
      blocked: null,
    });
    expect(cityReport(state, 99)).toBeNull();
  });

  it('reports the growth threshold, not what is left, and counts the turns from the stock', () => {
    const state = cityFixture({ population: 2, foodStored: 7 });
    const center = state.cities[0]?.tile ?? 0;
    owned(state, [center + 1, center - 1]);
    const report = cityReport(state, 1);
    if (report === null || report.foodSurplus <= 0) throw new Error('The fixture city should grow');
    const threshold = CITY_RULES.growth.base + CITY_RULES.growth.perInhabitant;
    expect(report.foodToGrow).toBe(threshold);
    expect(report.turnsToGrow).toBe(Math.ceil((threshold - 7) / report.foodSurplus));
  });

  it('offers every unit and missing building cheapest first, using current yield and stock', () => {
    const state = cityFixture({ productionStored: 10 });
    const center = state.cities[0]?.tile ?? 0;
    owned(state, [center + 1]);
    expect(productionOptions(state, 1).map(({ item, cost, turns }) => ({ item, cost, turns }))).toEqual([
      { item: { kind: 'unit', unitType: 'scout' }, cost: 15, turns: 3 },
      { item: { kind: 'unit', unitType: 'militia' }, cost: 20, turns: 5 },
      { item: { kind: 'unit', unitType: 'workers' }, cost: 25, turns: 8 },
      { item: { kind: 'unit', unitType: 'settlers' }, cost: 35, turns: 13 },
      { item: { kind: 'building', building: 'granary' }, cost: 40, turns: 15 },
      { item: { kind: 'building', building: 'workshop' }, cost: 50, turns: 20 },
    ]);
    const city = state.cities[0];
    if (city === undefined) throw new Error('Missing fixture city');
    city.buildings.push('granary');
    expect(productionOptions(state, 1).some((option) => option.item.kind === 'building' && option.item.building === 'granary')).toBe(false);
  });

  it('offers clearing first, then only improvements allowed by the worked tile', () => {
    const state = makeState({ units: [{ id: 1, type: 'workers', tile: 31 }] });
    state.map.tiles[31]!.owner = 0;
    state.map.tiles[31]!.vegetation = 'forest';
    expect(workOptions(state, 1)).toEqual([{ work: 'clear', turns: 4 }]);
    state.map.tiles[31]!.vegetation = 'none';
    expect(workOptions(state, 1)).toEqual([{ work: 'farm', turns: 5 }]);
    state.map.tiles[31]!.relief = 'hills';
    expect(workOptions(state, 1)).toEqual([{ work: 'farm', turns: 5 }, { work: 'mine', turns: 6 }]);
    state.cities = [{ id: 1, owner: 0, name: 'Essai', tile: 31, founded: 1, ...newCityFields() }];
    expect(workOptions(state, 1)).toEqual([]);
    expect(workOptions(state, 99)).toEqual([]);
  });

  it('adds worker jobs to legal commands and returns every new work refusal', () => {
    const worker = makeState({ units: [{ id: 1, type: 'workers', tile: 31 }] });
    worker.map.tiles[31]!.owner = 0;
    expect(legalCommands(worker, 1)).toContainEqual({ type: 'StartWork', unitId: 1, work: 'farm' });
    expect(unitsAwaitingOrders(worker, 0)).toEqual([1]);
    expect(applyCommand(makeState({ units: [{ id: 1, type: 'scout' }] }), 0, { type: 'StartWork', unitId: 1, work: 'farm' }))
      .toEqual({ ok: false, reason: 'CannotWork' });

    const foreign = makeState({ units: [{ id: 1, type: 'workers', tile: 31 }] });
    foreign.map.tiles[31]!.owner = 1;
    expect(applyCommand(foreign, 0, { type: 'StartWork', unitId: 1, work: 'farm' }))
      .toEqual({ ok: false, reason: 'NotYourTerritory' });
    expect(applyCommand(worker, 0, { type: 'StartWork', unitId: 1, work: 'mine' }))
      .toEqual({ ok: false, reason: 'BadWorkSite' });
    expect(applyCommand(makeState({ units: [{ id: 1, type: 'workers', movesLeft: 0, tile: 31 }] }), 0, { type: 'StartWork', unitId: 1, work: 'farm' }))
      .toEqual({ ok: false, reason: 'NoMovesLeft' });
  });

  it('starts work, spends movement, completes at the start of the owner’s turn, and can be cancelled', () => {
    const state = makeState({ units: [{ id: 1, type: 'workers', tile: 31 }] });
    state.map.tiles[31]!.owner = 0;
    const started = applyCommand(state, 0, { type: 'StartWork', unitId: 1, work: 'farm' });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.state.units[0]).toMatchObject({ movesLeft: 0, work: { work: 'farm', turnsLeft: 5 } });
    expect(unitsAwaitingOrders(started.state, 0)).toEqual([]);
    let current = started.state;
    for (let turn = 0; turn < 4; turn++) {
      const ended = applyCommand(current, 0, { type: 'EndTurn' });
      if (!ended.ok) throw new Error(`Unexpected refusal: ${ended.reason}`);
      current = ended.state;
    }
    expect(current.units[0]?.work?.turnsLeft).toBe(1);
    const finished = applyCommand(current, 0, { type: 'EndTurn' });
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    expect(finished.state.map.tiles[31]?.improvement).toBe('farm');
    expect(finished.state.units[0]).toMatchObject({ movesLeft: 2, work: null });
    expect(finished.events).toContainEqual({ type: 'WorkCompleted', player: 0, unitId: 1, tile: 31, work: 'farm' });

    const working = structuredClone(finished.state);
    const unit = working.units[0];
    if (unit === undefined) throw new Error('Missing fixture worker');
    unit.work = { work: 'mine', turnsLeft: 4 };
    const moved = applyCommand(working, 0, { type: 'MoveUnit', unitId: 1, to: 32 });
    expect(moved.ok).toBe(true);
    if (moved.ok) {
      expect(moved.state.units[0]?.work).toBeNull();
      expect(moved.state.map.tiles[31]?.improvement).toBe('farm');
    }
  });

  it('finishes mines and clearing with the number of turns in their rule tables', () => {
    const jobs = [
      { work: 'mine' as const, vegetation: 'none' as const, relief: 'hills' as const, turns: 6 },
      { work: 'clear' as const, vegetation: 'forest' as const, relief: 'flat' as const, turns: 4 },
    ];
    for (const job of jobs) {
      let state = makeState({ units: [{ id: 1, type: 'workers', tile: 31 }] });
      state.map.tiles[31]!.owner = 0;
      state.map.tiles[31]!.vegetation = job.vegetation;
      state.map.tiles[31]!.relief = job.relief;
      const started = applyCommand(state, 0, { type: 'StartWork', unitId: 1, work: job.work });
      expect(started.ok).toBe(true);
      if (!started.ok) continue;
      state = started.state;
      expect(state.units[0]?.work?.turnsLeft).toBe(job.turns);
      for (let turn = 0; turn < job.turns; turn++) {
        const ended = applyCommand(state, 0, { type: 'EndTurn' });
        if (!ended.ok) throw new Error(`Unexpected refusal: ${ended.reason}`);
        state = ended.state;
      }
      expect(state.units[0]?.work).toBeNull();
      expect(state.map.tiles[31]?.vegetation).toBe('none');
      expect(state.map.tiles[31]?.improvement).toBe(job.work === 'mine' ? 'mine' : null);
    }
  });

  it('finishes a cleared tile before the city calculates this turn’s yield', () => {
    const state = cityFixture();
    const center = state.cities[0]?.tile ?? 0;
    const field = center + 1;
    owned(state, [field]);
    state.units = [{ id: 1, type: 'workers', owner: 0, tile: field, movesLeft: 0, destination: null, skipped: false, work: { work: 'farm', turnsLeft: 1 } }];
    const before = cityReport(state, 1)?.yield.food ?? 0;
    expect(before).toBe(tileYield(state, center).food + tileYield(state, field).food);
    const ended = engine.applyCommand(state, 0, { type: 'EndTurn' });
    expect(ended.ok).toBe(true);
    if (!ended.ok) return;
    expect(ended.state.map.tiles[field]?.improvement).toBe('farm');
    expect(cityReport(ended.state, 1)?.yield.food).toBe(before + IMPROVEMENT_YIELD_BONUS.farm.food);
    expect(ended.events[0]).toEqual({ type: 'TurnStarted', turn: 2 });
    expect(ended.events).toContainEqual({ type: 'WorkCompleted', player: 0, unitId: 1, tile: field, work: 'farm' });
  });
});

describe('city turns (F2)', () => {
  it('matches the report countdowns to growth and production over successive turns', () => {
    const state = cityFixture({ producing: { kind: 'unit', unitType: 'workers' } });
    const center = state.cities[0]?.tile ?? 0;
    const field = center + 1;
    owned(state, [field]);
    for (const tileIndex of tilesInRange(state.map, center, CITY_RULES.radius)) {
      if (state.map.tiles[tileIndex]?.owner === null) owned(state, [tileIndex], 1);
    }

    const first = cityReport(state, 1);
    if (first === null || first.turnsToGrow === null || first.turnsToComplete === null) throw new Error('Missing fixture report');
    const growIn = first.turnsToGrow;
    const doneIn = first.turnsToComplete;
    expect(growIn).toBe(Math.ceil(CITY_RULES.growth.base / first.foodSurplus));
    expect(doneIn).toBe(Math.ceil(UNIT_RULES.workers.cost / first.yield.production));
    expect(growIn).toBeLessThan(doneIn);

    let current = state;
    for (let turn = 0; turn < doneIn; turn++) {
      const report = cityReport(current, 1);
      if (report === null) throw new Error('Missing fixture report');
      if (turn < growIn) expect(report.turnsToGrow).toBe(growIn - turn);
      expect(report.turnsToComplete).toBe(doneIn - turn);
      const advanced = advanceCities(current, 0);
      expect(advanced.events.some((event) => event.type === 'CityGrew')).toBe(report.turnsToGrow === 1);
      expect(advanced.events.some((event) => event.type === 'ProductionCompleted')).toBe(report.turnsToComplete === 1);
      current = advanced.state;
    }
    expect(current.cities[0]).toMatchObject({
      population: 2, producing: null, productionStored: doneIn * first.yield.production - UNIT_RULES.workers.cost,
    });
  });

  it('grows on the reported turn and keeps the remaining food', () => {
    const state = cityFixture();
    const center = state.cities[0]?.tile ?? 0;
    const foodTile = center + 1;
    owned(state, [foodTile]);
    for (const tileIndex of tilesInRange(state.map, center, CITY_RULES.radius)) {
      if (state.map.tiles[tileIndex]?.owner === null) owned(state, [tileIndex], 1);
    }
    const report = cityReport(state, 1);
    const turns = report?.turnsToGrow ?? 0;
    const surplus = report?.foodSurplus ?? 0;
    expect(turns).toBe(Math.ceil(CITY_RULES.growth.base / surplus));
    let current = state;
    for (let turn = 0; turn < turns - 1; turn++) current = advanceCities(current, 0).state;
    expect(current.cities[0]?.population).toBe(1);
    const grew = advanceCities(current, 0);
    expect(grew.state.cities[0]).toMatchObject({ population: 2, foodStored: turns * surplus - CITY_RULES.growth.base });
    expect(grew.events).toContainEqual({ type: 'CityGrew', player: 0, cityId: 1, population: 2 });
  });

  it('runs the city tick at the start of its owner’s turn through EndTurn', () => {
    let state = cityFixture();
    const center = state.cities[0]?.tile ?? 0;
    owned(state, [center + 1]);
    for (const tileIndex of tilesInRange(state.map, center, CITY_RULES.radius)) {
      if (state.map.tiles[tileIndex]?.owner === null) owned(state, [tileIndex], 1);
    }
    const report = cityReport(state, 1);
    const turns = report?.turnsToGrow ?? 0;
    const surplus = report?.foodSurplus ?? 0;
    for (let turn = 0; turn < turns - 1; turn++) {
      const ended = engine.applyCommand(state, 0, { type: 'EndTurn' });
      if (!ended.ok) throw new Error(`Unexpected refusal: ${ended.reason}`);
      state = ended.state;
    }
    expect(state.cities[0]?.population).toBe(1);
    const ended = engine.applyCommand(state, 0, { type: 'EndTurn' });
    expect(ended.ok).toBe(true);
    if (!ended.ok) return;
    expect(ended.state.cities[0]).toMatchObject({ population: 2, foodStored: turns * surplus - CITY_RULES.growth.base });
    expect(ended.events[0]).toEqual({ type: 'TurnStarted', turn: turns + 1 });
    expect(ended.events).toContainEqual({ type: 'CityGrew', player: 0, cityId: 1, population: 2 });
  });

  it('starves after the reported number of turns, but preserves a one-person city', () => {
    const state = cityFixture({ population: 2 });
    const center = state.cities[0]?.tile ?? 0;
    const barren = center + 1;
    owned(state, [barren]);
    const barrenTile = state.map.tiles[barren];
    if (barrenTile === undefined) throw new Error('Missing fixture tile');
    barrenTile.terrain = 'desert';
    for (const tileIndex of tilesInRange(state.map, center, CITY_RULES.radius)) {
      if (state.map.tiles[tileIndex]?.owner === null) owned(state, [tileIndex], 1);
    }
    // A stock equal to one turn's deficit lasts exactly one turn.
    const deficit = -(cityReport(state, 1)?.foodSurplus ?? 0);
    expect(deficit).toBeGreaterThan(0);
    state.cities[0]!.foodStored = deficit;
    expect(cityReport(state, 1)?.turnsToStarve).toBe(2);
    const first = advanceCities(state, 0);
    const second = advanceCities(first.state, 0);
    expect(second.state.cities[0]).toMatchObject({ population: 1, foodStored: 0 });
    expect(second.events).toContainEqual({ type: 'CityStarved', player: 0, cityId: 1, population: 1 });
    const alone = advanceCities(second.state, 0);
    expect(alone.state.cities[0]?.population).toBe(1);
    expect(alone.state.cities[0]?.foodStored).toBeGreaterThanOrEqual(0);
    expect(alone.events.some((event) => event.type === 'CityStarved')).toBe(false);
    // The city tile alone feeds one inhabitant: a lone city cannot starve.
    expect(CITY_TILE.minimum.food + CITY_TILE.bonus.food).toBeGreaterThanOrEqual(CITY_RULES.foodPerInhabitant);
  });

  it('blocks settlers at one inhabitant, then completes them after the city grows', () => {
    const state = cityFixture({ productionStored: 34, producing: { kind: 'unit', unitType: 'settlers' } });
    const center = state.cities[0]?.tile ?? 0;
    owned(state, [center + 1]);
    for (const tileIndex of tilesInRange(state.map, center, CITY_RULES.radius)) {
      if (state.map.tiles[tileIndex]?.owner === null) owned(state, [tileIndex], 1);
    }
    const blocked = cityReport(state, 1);
    expect(blocked).toMatchObject({ blocked: 'NeedsPopulation', turnsToComplete: null });
    const growIn = blocked?.turnsToGrow ?? 0;
    expect(growIn).toBeGreaterThanOrEqual(2);
    let current = advanceCities(state, 0).state;
    expect(current.cities[0]?.productionStored).toBe(UNIT_RULES.settlers.cost);
    expect(current.units).toHaveLength(0);
    for (let turn = 0; turn < growIn - 2; turn++) current = advanceCities(current, 0).state;
    expect(current.units).toHaveLength(0);
    const completed = advanceCities(current, 0);
    expect(completed.state.cities[0]).toMatchObject({ population: 1, producing: null, productionStored: 2 });
    expect(completed.state.units).toHaveLength(1);
    expect(completed.state.units[0]).toMatchObject({ type: 'settlers', owner: 0, tile: center, movesLeft: 2 });
    expect(completed.events).toContainEqual({
      type: 'ProductionCompleted', player: 0, cityId: 1, item: { kind: 'unit', unitType: 'settlers' }, unitId: 1,
    });
  });

  it('adds a finished building bonus on the following city tick', () => {
    const state = cityFixture({ productionStored: 49, producing: { kind: 'building', building: 'workshop' } });
    const center = state.cities[0]?.tile ?? 0;
    owned(state, [center + 1]);
    for (const tileIndex of tilesInRange(state.map, center, CITY_RULES.radius)) {
      if (state.map.tiles[tileIndex]?.owner === null) owned(state, [tileIndex], 1);
    }
    const before = cityReport(state, 1);
    expect(before?.turnsToComplete).toBe(1);
    const completed = advanceCities(state, 0);
    expect(completed.state.cities[0]?.buildings).toEqual(['workshop']);
    expect(completed.events).toContainEqual({
      type: 'ProductionCompleted', player: 0, cityId: 1, item: { kind: 'building', building: 'workshop' }, unitId: null,
    });
    expect(cityReport(completed.state, 1)?.yield.production).toBe((before?.yield.production ?? 0) + 2);
  });

  it('keeps production when the city changes its current item', () => {
    const state = cityFixture({ productionStored: 17 });
    const selected = applyCommand(state, 0, { type: 'SetProduction', cityId: 1, item: { kind: 'unit', unitType: 'workers' } });
    expect(selected.ok).toBe(true);
    if (!selected.ok) return;
    expect(selected.state.cities[0]?.productionStored).toBe(17);
  });

  it('expands one best bordering tile at each increasing cost without taking foreign land', () => {
    const state = cityFixture({ borderProgress: 6 });
    const center = state.cities[0]?.tile ?? 0;
    const firstRing = tilesInRange(state.map, center, 1);
    owned(state, firstRing);
    const area = tilesInRange(state.map, center, CITY_RULES.radius);
    const ringTwo = area.filter((tile) => !firstRing.includes(tile) && tile !== center);
    const foreign = ringTwo[0];
    if (foreign === undefined) throw new Error('Missing ring tile');
    owned(state, [foreign], 1);
    const candidates = ringTwo.filter((tile) => tile !== foreign);
    for (const [rank, tile] of candidates.entries()) {
      const ground = state.map.tiles[tile];
      if (ground !== undefined) {
        ground.terrain = rank === 0 ? 'plains' : 'grassland';
        ground.relief = rank === 0 ? 'hills' : 'flat';
      }
    }
    const first = advanceCities(state, 0);
    const expandedTile = first.events.find((event) => event.type === 'TerritoryExpanded');
    expect(expandedTile).toEqual({ type: 'TerritoryExpanded', player: 0, cityId: 1, tile: candidates[0] });
    expect(first.state.map.tiles[foreign]?.owner).toBe(1);
    expect(first.state.cities[0]?.borderProgress).toBe(0);
    let current = first.state;
    for (let turn = 0; turn < 5; turn++) current = advanceCities(current, 0).state;
    expect(advanceCities(current, 0).events.some((event) => event.type === 'TerritoryExpanded')).toBe(true);
  });
});

describe('saved games of F1', () => {
  it('round-trips an F2 city and a worker in the middle of a job', () => {
    const state = cityFixture({ population: 3, foodStored: 4, productionStored: 12, producing: { kind: 'building', building: 'granary' }, focus: 'food', borderProgress: 5 });
    const city = state.cities[0];
    if (city === undefined) throw new Error('Missing fixture city');
    city.buildings.push('workshop');
    const tile = state.map.tiles[31];
    if (tile === undefined) throw new Error('Missing fixture work tile');
    tile.improvement = 'mine';
    state.units = [{ id: 1, type: 'workers', owner: 0, tile: 31, movesLeft: 0, destination: null, skipped: false, work: { work: 'clear', turnsLeft: 3 } }];
    state.nextUnitId = 2;
    state.nextCityId = 2;

    const saved = serialize(state);
    const loaded = deserialize(saved);
    expect(loaded).toEqual({ ok: true, state: JSON.parse(saved) as GameState });
    if (loaded.ok) expect(serialize(loaded.state)).toBe(saved);
  });

  it('load again, upgraded to the current format', () => {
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
    expect(deserialize(JSON.stringify({ ...oldFormat, version: 7 }))).toEqual({ ok: false, reason: 'WrongVersion', found: 7, expected: SAVE_VERSION });
  });
});
