import { produce } from 'immer';
import { engine as realEngine } from '../engine';
import type {
  Building,
  City,
  CityId,
  CityReport,
  Command,
  CommandResult,
  EngineApi,
  GameEvent,
  GameState,
  Improvement,
  PlayerId,
  ProductionItem,
  ProductionOption,
  TileIndex,
  UnitId,
  UnitType,
  WorkOption,
  Yield,
} from '../engine/contract';
import { neighbors, tilesInRange } from '../engine/hex';
import { CITY_RULES } from '../engine/rules/cities';
import { CLEARING_TURNS, IMPROVEMENT_RULES } from '../engine/rules/works';

const ALL_UNITS: readonly UnitType[] = ['scout', 'militia', 'workers', 'settlers'];
const ALL_BUILDINGS: readonly Building[] = ['granary', 'workshop'];
const ALL_IMPROVEMENTS: readonly Improvement[] = ['farm', 'mine'];

function itemCost(item: ProductionItem): number {
  return item.kind === 'unit'
    ? realEngine.unitTypeInfo(item.unitType).cost
    : realEngine.buildingInfo(item.building).cost;
}

function scoreTile(y: Yield, focus: City['focus']): number {
  if (focus === 'food') return y.food * 4 + y.production;
  if (focus === 'production') return y.production * 4 + y.food;
  return y.food * 2 + y.production * 2;
}

function computeCitySelection(
  state: GameState,
  city: City,
  claimedByOlder: ReadonlySet<TileIndex>,
): { workableTiles: TileIndex[]; workedTiles: TileIndex[] } {
  const grid = { width: state.map.width, height: state.map.height };
  const workableTiles = tilesInRange(grid, city.tile, CITY_RULES.radius)
    .filter((t) => state.map.tiles[t]?.owner === city.owner)
    .sort((a, b) => a - b);

  const candidates = workableTiles.filter(
    (t) =>
      t !== city.tile &&
      !claimedByOlder.has(t) &&
      state.map.tiles[t]?.relief !== 'mountains',
  );

  const workedTiles: TileIndex[] = [city.tile];
  const centerYield = realEngine.tileYield(state, city.tile);
  const buildingFood = city.buildings.reduce(
    (acc, b) => acc + realEngine.buildingInfo(b).yieldBonus.food,
    0,
  );
  let currentFood = centerYield.food + buildingFood;
  const foodNeeded = city.population * CITY_RULES.foodPerInhabitant;

  const remaining = [...candidates];
  while (workedTiles.length < 1 + city.population && remaining.length > 0) {
    const slotsLeft = 1 + city.population - workedTiles.length;
    const hungry = currentFood < foodNeeded;
    remaining.sort((a, b) => {
      const ya = realEngine.tileYield(state, a);
      const yb = realEngine.tileYield(state, b);
      if (hungry && currentFood + ya.food * slotsLeft < foodNeeded !== (currentFood + yb.food * slotsLeft < foodNeeded)) {
        return yb.food - ya.food;
      }
      const diff = scoreTile(yb, city.focus) - scoreTile(ya, city.focus);
      return diff !== 0 ? diff : a - b;
    });
    const picked = remaining.shift()!;
    workedTiles.push(picked);
    currentFood += realEngine.tileYield(state, picked).food;
  }

  return { workableTiles, workedTiles };
}

function buildCityReport(state: GameState, cityId: CityId): CityReport | null {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city) return null;

  const claimedByOlder = new Set<TileIndex>();
  const olderCities = state.cities
    .filter((c) => c.owner === city.owner && c.id < city.id)
    .sort((a, b) => a.id - b.id);
  for (const older of olderCities) {
    const sel = computeCitySelection(state, older, claimedByOlder);
    for (const t of sel.workedTiles) claimedByOlder.add(t);
  }

  const { workableTiles, workedTiles } = computeCitySelection(state, city, claimedByOlder);

  let food = 0;
  let production = 0;
  for (const t of workedTiles) {
    const y = realEngine.tileYield(state, t);
    food += y.food;
    production += y.production;
  }
  for (const b of city.buildings) {
    const bonus = realEngine.buildingInfo(b).yieldBonus;
    food += bonus.food;
    production += bonus.production;
  }

  const foodEaten = city.population * CITY_RULES.foodPerInhabitant;
  const foodSurplus = food - foodEaten;
  const foodToGrow =
    CITY_RULES.growth.base + CITY_RULES.growth.perInhabitant * (city.population - 1);
  const turnsToGrow =
    foodSurplus > 0
      ? Math.max(1, Math.ceil(Math.max(1, foodToGrow - city.foodStored) / foodSurplus))
      : null;
  const turnsToStarve =
    foodSurplus < 0 && city.population > 1
      ? Math.floor(city.foodStored / -foodSurplus) + 1
      : null;

  const productionCost = city.producing ? itemCost(city.producing) : null;
  const blocked =
    city.producing?.kind === 'unit' &&
    realEngine.unitTypeInfo(city.producing.unitType).populationCost >= city.population
      ? 'NeedsPopulation'
      : null;
  const turnsToComplete =
    city.producing !== null &&
    productionCost !== null &&
    blocked === null &&
    production > 0
      ? Math.max(1, Math.ceil(Math.max(0, productionCost - city.productionStored) / production))
      : null;

  return {
    cityId: city.id,
    workedTiles,
    workableTiles,
    yield: { food, production },
    foodEaten,
    foodSurplus,
    foodToGrow,
    turnsToGrow,
    turnsToStarve,
    productionCost,
    turnsToComplete,
    blocked,
  };
}

function getWorkOptions(state: GameState, unitId: UnitId): WorkOption[] {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || !realEngine.unitTypeInfo(unit.type).doesWork) return [];
  if (unit.movesLeft <= 0 || unit.skipped || unit.destination !== null) return [];
  const tile = state.map.tiles[unit.tile];
  if (!tile || tile.owner !== unit.owner) return [];
  if (state.cities.some((c) => c.tile === unit.tile)) return [];

  const options: WorkOption[] = [];
  if (tile.vegetation !== 'none') {
    options.push({ work: 'clear', turns: CLEARING_TURNS[tile.vegetation] });
    return options;
  }

  for (const imp of ALL_IMPROVEMENTS) {
    const rule = IMPROVEMENT_RULES[imp];
    if (
      tile.improvement !== imp &&
      rule.terrains.includes(tile.terrain) &&
      rule.reliefs.includes(tile.relief)
    ) {
      options.push({ work: imp, turns: rule.turns });
    }
  }
  return options;
}

function simulateTurnLife(baseState: GameState): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let state = produce(baseState, (draft) => {
    for (const unit of draft.units) {
      if (!unit.work) continue;
      unit.work.turnsLeft -= 1;
      if (unit.work.turnsLeft <= 0) {
        const doneWork = unit.work.work;
        const tile = draft.map.tiles[unit.tile];
        if (tile) {
          if (doneWork === 'clear') tile.vegetation = 'none';
          else tile.improvement = doneWork;
        }
        unit.work = null;
        unit.movesLeft = realEngine.unitTypeInfo(unit.type).moves;
        unit.skipped = false;
        events.push({
          type: 'WorkCompleted',
          player: unit.owner,
          unitId: unit.id,
          tile: unit.tile,
          work: doneWork,
        });
      }
    }
  });

  const cityIds = state.cities.map((c) => c.id).sort((a, b) => a - b);
  for (const cityId of cityIds) {
    const report = buildCityReport(state, cityId);
    if (!report) continue;
    state = produce(state, (draft) => {
      const city = draft.cities.find((c) => c.id === cityId);
      if (!city) return;

      city.foodStored += report.foodSurplus;
      if (city.foodStored >= report.foodToGrow) {
        city.foodStored -= report.foodToGrow;
        city.population += 1;
        events.push({
          type: 'CityGrew',
          player: city.owner,
          cityId: city.id,
          population: city.population,
        });
      } else if (city.foodStored < 0) {
        city.foodStored = 0;
        if (city.population > 1) {
          city.population -= 1;
          events.push({
            type: 'CityStarved',
            player: city.owner,
            cityId: city.id,
            population: city.population,
          });
        }
      }

      city.productionStored += report.yield.production;
      if (city.producing !== null && report.productionCost !== null) {
        if (report.blocked === 'NeedsPopulation') {
          city.productionStored = Math.min(city.productionStored, report.productionCost);
        } else if (city.productionStored >= report.productionCost) {
          const finished = city.producing;
          city.productionStored -= report.productionCost;
          city.producing = null;
          let madeUnitId: UnitId | null = null;
          if (finished.kind === 'unit') {
            const info = realEngine.unitTypeInfo(finished.unitType);
            if (info.populationCost > 0 && city.population > info.populationCost) {
              city.population -= info.populationCost;
            }
            madeUnitId = draft.nextUnitId++;
            draft.units.push({
              id: madeUnitId,
              type: finished.unitType,
              owner: city.owner,
              tile: city.tile,
              movesLeft: info.moves,
              destination: null,
              skipped: false,
              work: null,
            });
          } else if (!city.buildings.includes(finished.building)) {
            city.buildings.push(finished.building);
          }
          events.push({
            type: 'ProductionCompleted',
            player: city.owner,
            cityId: city.id,
            item: finished,
            unitId: madeUnitId,
          });
        }
      }

      const grid = { width: draft.map.width, height: draft.map.height };
      const ring1 = new Set(tilesInRange(grid, city.tile, 1));
      const inRadius = tilesInRange(grid, city.tile, CITY_RULES.radius);
      const extraOwned = inRadius.filter(
        (t) => !ring1.has(t) && draft.map.tiles[t]?.owner === city.owner,
      ).length;
      const borderCost = CITY_RULES.borderCost.base + CITY_RULES.borderCost.perTile * extraOwned;
      city.borderProgress +=
        CITY_RULES.borderGain.perTurn + CITY_RULES.borderGain.perInhabitant * city.population;
      if (city.borderProgress >= borderCost) {
        const free = inRadius.filter(
          (t) =>
            draft.map.tiles[t]?.owner === null &&
            neighbors(grid, t).some((n) => draft.map.tiles[n]?.owner === city.owner),
        );
        if (free.length > 0) {
          free.sort((a, b) => {
            const ya = realEngine.tileYield(draft, a);
            const yb = realEngine.tileYield(draft, b);
            const diff = yb.food + yb.production - (ya.food + ya.production);
            return diff !== 0 ? diff : a - b;
          });
          const claimed = free[0]!;
          draft.map.tiles[claimed]!.owner = city.owner;
          city.borderProgress -= borderCost;
          events.push({ type: 'TerritoryExpanded', player: city.owner, cityId: city.id, tile: claimed });
        }
      }
    });
  }

  return { state, events };
}

export const doublure: EngineApi = {
  ...realEngine,

  cityReport(state: GameState, cityId: CityId): CityReport | null {
    return buildCityReport(state, cityId);
  },

  productionOptions(state: GameState, cityId: CityId): ProductionOption[] {
    const city = state.cities.find((c) => c.id === cityId);
    const report = buildCityReport(state, cityId);
    if (!city || !report) return [];
    const items: ProductionItem[] = [
      ...ALL_UNITS.map((unitType): ProductionItem => ({ kind: 'unit', unitType })),
      ...ALL_BUILDINGS.filter((b) => !city.buildings.includes(b)).map(
        (building): ProductionItem => ({ kind: 'building', building }),
      ),
    ];
    return items
      .map((item) => {
        const cost = itemCost(item);
        const rem = Math.max(0, cost - city.productionStored);
        const turns =
          report.yield.production > 0 ? Math.max(1, Math.ceil(rem / report.yield.production)) : null;
        return { item, cost, turns };
      })
      .sort((a, b) => a.cost - b.cost);
  },

  workOptions(state: GameState, unitId: UnitId): WorkOption[] {
    return getWorkOptions(state, unitId);
  },

  legalCommands(state: GameState, unitId: UnitId): Command[] {
    const base = realEngine.legalCommands(state, unitId);
    const works = getWorkOptions(state, unitId).map(
      (opt): Command => ({ type: 'StartWork', unitId, work: opt.work }),
    );
    if (works.length === 0) return base;
    const skipIdx = base.findIndex((c) => c.type === 'SkipUnit');
    if (skipIdx === -1) return [...base, ...works];
    return [...base.slice(0, skipIdx), ...works, ...base.slice(skipIdx)];
  },

  applyCommand(state: GameState, playerId: PlayerId, command: Command): CommandResult {
    if (command.type === 'StartWork') {
      if (state.currentPlayer !== playerId) return { ok: false, reason: 'NotYourTurn' };
      const unit = state.units.find((u) => u.id === command.unitId);
      if (!unit) return { ok: false, reason: 'UnknownUnit' };
      if (unit.owner !== playerId) return { ok: false, reason: 'NotYourUnit' };
      if (unit.movesLeft <= 0 || unit.skipped || unit.destination !== null) {
        return { ok: false, reason: 'NoMovesLeft' };
      }
      if (!realEngine.unitTypeInfo(unit.type).doesWork) return { ok: false, reason: 'CannotWork' };
      const tile = state.map.tiles[unit.tile];
      if (!tile || tile.owner !== playerId) return { ok: false, reason: 'NotYourTerritory' };
      const opt = getWorkOptions(state, unit.id).find((o) => o.work === command.work);
      if (!opt) return { ok: false, reason: 'BadWorkSite' };

      const nextState = produce(state, (draft) => {
        const target = draft.units.find((u) => u.id === unit.id);
        if (target) {
          target.work = { work: opt.work, turnsLeft: opt.turns };
          target.movesLeft = 0;
        }
      });
      return { ok: true, state: nextState, events: [] };
    }

    let preparedState = state;
    if ('unitId' in command) {
      const u = state.units.find((candidate) => candidate.id === command.unitId);
      if (u && u.owner === playerId && u.work !== null && u.movesLeft > 0) {
        preparedState = produce(state, (draft) => {
          const target = draft.units.find((candidate) => candidate.id === command.unitId);
          if (target) target.work = null;
        });
      }
    }

    const res = realEngine.applyCommand(preparedState, playerId, command);
    if (!res.ok || command.type !== 'EndTurn') return res;

    const life = simulateTurnLife(res.state);
    return { ok: true, state: life.state, events: [...res.events, ...life.events] };
  },
};
