import type {
  City,
  CityId,
  CityReport,
  GameEvent,
  GameState,
  PlayerId,
  ProductionItem,
  ProductionOption,
  TileIndex,
  UnitId,
  Work,
  WorkOption,
  Yield,
} from './contract';
import { produce } from 'immer';
import { distance, neighbors, tilesInRange } from './hex';
import { BUILDING_RULES, buildingInfo } from './rules/buildings';
import { CITY_RULES } from './rules/cities';
import { CLEARING_TURNS, IMPROVEMENT_RULES } from './rules/works';
import { UNIT_RULES, unitTypeInfo } from './rules/units';
import { CITY_TILE, landYield } from './rules/yields';

const PRODUCTION_ORDER: readonly ProductionItem[] = [
  { kind: 'unit', unitType: 'settlers' },
  { kind: 'unit', unitType: 'scout' },
  { kind: 'unit', unitType: 'militia' },
  { kind: 'unit', unitType: 'workers' },
  { kind: 'building', building: 'granary' },
  { kind: 'building', building: 'workshop' },
];

const WORK_ORDER: readonly Work[] = ['clear', 'farm', 'mine'];

export interface CityTurnResult {
  state: GameState;
  events: GameEvent[];
}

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

function yieldScore(city: City, yieldValue: Yield): number {
  const weights = CITY_RULES.selectionWeights[city.focus];
  return yieldValue.food * weights.food + yieldValue.production * weights.production;
}

function workableTiles(state: GameState, city: City): TileIndex[] {
  const grid = { width: state.map.width, height: state.map.height };
  const owned = tilesInRange(grid, city.tile, CITY_RULES.radius)
    .filter((tile) => tile !== city.tile && state.map.tiles[tile]?.owner === city.owner)
    .sort((a, b) => a - b);
  return [city.tile, ...owned];
}

function workedTilesForCities(state: GameState): Record<number, TileIndex[]> {
  const reservations = new Set<TileIndex>();
  const result: Record<number, TileIndex[]> = {};
  const cities = [...state.cities].sort((a, b) => a.id - b.id);

  for (const city of cities) {
    const center = city.tile;
    const selected: TileIndex[] = [];
    if (state.map.tiles[center] !== undefined && !reservations.has(center)) {
      selected.push(center);
      reservations.add(center);
    }

    const candidates = workableTiles(state, city)
      .filter((tile) => tile !== center && !reservations.has(tile));
    const extraSlots = Math.max(0, Math.floor(city.population));
    const foodNeeded = Math.max(0, city.population) * CITY_RULES.foodPerInhabitant;
    const centerFood = selected.reduce((total, tile) => total + tileYield(state, tile).food, 0);
    const bestFood = [...candidates]
      .sort((a, b) => tileYield(state, b).food - tileYield(state, a).food || a - b)
      .slice(0, extraSlots)
      .reduce((total, tile) => total + tileYield(state, tile).food, 0);
    const canAvoidFamine = city.foodStored + centerFood + bestFood >= foodNeeded;
    let selectedFood = centerFood;

    for (let slot = 0; slot < extraSlots && candidates.length > 0; slot++) {
      const prioritizeFood = canAvoidFamine && city.foodStored + selectedFood < foodNeeded;
      let bestIndex = 0;
      let bestScore = Number.NEGATIVE_INFINITY;
      for (let index = 0; index < candidates.length; index++) {
        const tile = candidates[index];
        if (tile === undefined) continue;
        const tileValue = tileYield(state, tile);
        const score = prioritizeFood ? tileValue.food : yieldScore(city, tileValue);
        const bestTile = candidates[bestIndex];
        if (score > bestScore || (score === bestScore && bestTile !== undefined && tile < bestTile)) {
          bestIndex = index;
          bestScore = score;
        }
      }
      const chosen = candidates.splice(bestIndex, 1)[0];
      if (chosen === undefined) break;
      selected.push(chosen);
      reservations.add(chosen);
      selectedFood += tileYield(state, chosen).food;
    }
    result[city.id] = selected;
  }
  return result;
}

function addYields(left: Yield, right: Yield): Yield {
  return { food: left.food + right.food, production: left.production + right.production };
}

function cityYield(state: GameState, city: City, worked: readonly TileIndex[]): Yield {
  let total: Yield = { food: 0, production: 0 };
  for (const tile of worked) total = addYields(total, tileYield(state, tile));
  for (const building of city.buildings) total = addYields(total, buildingInfo(building).yieldBonus);
  return total;
}

function foodForGrowth(population: number): number {
  return CITY_RULES.growth.base + CITY_RULES.growth.perInhabitant * (population - 1);
}

function productionCost(item: ProductionItem): number {
  return item.kind === 'unit' ? UNIT_RULES[item.unitType].cost : BUILDING_RULES[item.building].cost;
}

export function cityReport(state: GameState, cityId: CityId): CityReport | null {
  const city = state.cities.find((candidate) => candidate.id === cityId);
  if (city === undefined) return null;
  const allocations = workedTilesForCities(state);
  const worked = allocations[city.id] ?? [];
  const yieldValue = cityYield(state, city, worked);
  const foodEaten = city.population * CITY_RULES.foodPerInhabitant;
  const foodSurplus = yieldValue.food - foodEaten;
  const growthCost = foodForGrowth(city.population);
  const foodToGrow = Math.max(0, growthCost - city.foodStored);
  const item = city.producing;
  const cost = item === null ? null : productionCost(item);
  const blocked = item?.kind === 'unit' && UNIT_RULES[item.unitType].populationCost > 0
    && city.population <= UNIT_RULES[item.unitType].populationCost
    ? 'NeedsPopulation'
    : null;
  const turnsToGrow = foodSurplus > 0 ? Math.max(1, Math.ceil(foodToGrow / foodSurplus)) : null;
  const turnsToStarve = city.population > 1 && foodSurplus < 0
    ? Math.max(1, Math.floor(city.foodStored / -foodSurplus) + 1)
    : null;
  const turnsToComplete = cost !== null && yieldValue.production > 0 && blocked === null
    ? Math.max(1, Math.ceil((cost - city.productionStored) / yieldValue.production))
    : null;
  return {
    cityId,
    workedTiles: [...worked],
    workableTiles: workableTiles(state, city),
    yield: yieldValue,
    foodEaten,
    foodSurplus,
    foodToGrow,
    turnsToGrow,
    turnsToStarve,
    productionCost: cost,
    turnsToComplete,
    blocked,
  };
}

export function productionOptions(state: GameState, cityId: CityId): ProductionOption[] {
  const city = state.cities.find((candidate) => candidate.id === cityId);
  if (city === undefined) return [];
  const report = cityReport(state, city.id);
  if (report === null) return [];
  return PRODUCTION_ORDER
    .filter((item) => item.kind !== 'building' || !city.buildings.includes(item.building))
    .map((item) => {
      const cost = productionCost(item);
      const turns = report.yield.production > 0
        ? Math.max(1, Math.ceil((cost - city.productionStored) / report.yield.production))
        : null;
      return { item, cost, turns };
    })
    .sort((a, b) => a.cost - b.cost || PRODUCTION_ORDER.indexOf(a.item) - PRODUCTION_ORDER.indexOf(b.item));
}

export function workOptions(state: GameState, unitId: UnitId): WorkOption[] {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (unit === undefined || !unitTypeInfo(unit.type).doesWork) return [];
  const tile = state.map.tiles[unit.tile];
  if (tile === undefined || tile.owner !== unit.owner || state.cities.some((city) => city.tile === unit.tile)) return [];

  const options: WorkOption[] = [];
  if (tile.vegetation !== 'none') {
    options.push({ work: 'clear', turns: CLEARING_TURNS[tile.vegetation] });
  } else {
    for (const improvement of ['farm', 'mine'] as const) {
      const rule = IMPROVEMENT_RULES[improvement];
      if (tile.improvement !== improvement && rule.terrains.includes(tile.terrain) && rule.reliefs.includes(tile.relief)) {
        options.push({ work: improvement, turns: rule.turns });
      }
    }
  }
  return options.sort((a, b) => WORK_ORDER.indexOf(a.work) - WORK_ORDER.indexOf(b.work));
}

/** One turn of a player's cities, in city-id order. Tile assignments are reserved oldest-first. */
export function advanceCities(state: GameState, playerId: PlayerId): CityTurnResult {
  let nextState = state;
  const events: GameEvent[] = [];
  const allocations = workedTilesForCities(state);
  const cityIds = state.cities.filter((city) => city.owner === playerId).map((city) => city.id).sort((a, b) => a - b);
  const grid = { width: state.map.width, height: state.map.height };

  for (const cityId of cityIds) {
    const city = nextState.cities.find((candidate) => candidate.id === cityId);
    if (city === undefined) continue;
    const report = cityReportForWork(nextState, city, allocations[cityId] ?? []);
    const foodSurplus = report.yield.food - report.foodEaten;
    const foodStored = city.foodStored + foodSurplus;
    let population = city.population;
    let nextFoodStored = foodStored;
    const cityEvents: GameEvent[] = [];
    const growthCost = foodForGrowth(population);
    if (nextFoodStored >= growthCost) {
      population++;
      nextFoodStored -= growthCost;
      cityEvents.push({ type: 'CityGrew', player: city.owner, cityId, population });
    } else if (nextFoodStored < 0) {
      if (population > 1) {
        population--;
        cityEvents.push({ type: 'CityStarved', player: city.owner, cityId, population });
      }
      nextFoodStored = 0;
    }

    let productionStored = city.productionStored + report.yield.production;
    let producing = city.producing;
    let unitId: UnitId | null = null;
    let completedItem: ProductionItem | null = null;
    if (producing !== null) {
      const cost = productionCost(producing);
      const populationCost = producing.kind === 'unit' ? UNIT_RULES[producing.unitType].populationCost : 0;
      if (population <= populationCost) {
        productionStored = Math.min(productionStored, cost);
      } else if (productionStored >= cost) {
        productionStored -= cost;
        completedItem = producing;
        producing = null;
        if (completedItem.kind === 'unit') {
          unitId = nextState.nextUnitId;
          population -= populationCost;
        }
      }
    }

    nextState = updateCityStocks(nextState, cityId, population, nextFoodStored, productionStored, producing, completedItem, unitId);
    if (completedItem !== null) {
      cityEvents.push({ type: 'ProductionCompleted', player: city.owner, cityId, item: completedItem, unitId });
    }

    const border = expandTerritory(nextState, cityId, playerId, population, grid);
    nextState = border.state;
    events.push(...cityEvents, ...border.events);
  }
  return { state: nextState, events };
}

function cityReportForWork(state: GameState, city: City, worked: readonly TileIndex[]): Pick<CityReport, 'yield' | 'foodEaten'> {
  return {
    yield: cityYield(state, city, worked),
    foodEaten: city.population * CITY_RULES.foodPerInhabitant,
  };
}

function updateCityStocks(
  state: GameState,
  cityId: CityId,
  population: number,
  foodStored: number,
  productionStored: number,
  producing: ProductionItem | null,
  completedItem: ProductionItem | null,
  unitId: UnitId | null,
): GameState {
  return produce(state, (draft) => {
    const city = draft.cities.find((candidate) => candidate.id === cityId);
    if (city === undefined) return;
    city.population = population;
    city.foodStored = foodStored;
    city.productionStored = productionStored;
    city.producing = producing;
    if (completedItem?.kind === 'building' && !city.buildings.includes(completedItem.building)) {
      city.buildings.push(completedItem.building);
    }
    if (unitId !== null && completedItem?.kind === 'unit') {
      const unitType = completedItem.unitType;
      draft.units.push({
        id: unitId,
        type: unitType,
        owner: city.owner,
        tile: city.tile,
        movesLeft: unitTypeInfo(unitType).moves,
        destination: null,
        skipped: false,
        work: null,
      });
      draft.nextUnitId++;
    }
  });
}

function expandTerritory(
  state: GameState,
  cityId: CityId,
  playerId: PlayerId,
  population: number,
  grid: { width: number; height: number },
): CityTurnResult {
  const city = state.cities.find((candidate) => candidate.id === cityId);
  if (city === undefined) return { state, events: [] };
  let nextState = produce(state, (draft) => {
    const target = draft.cities.find((candidate) => candidate.id === cityId);
    if (target !== undefined) target.borderProgress += CITY_RULES.borderGain.perTurn + CITY_RULES.borderGain.perInhabitant * population;
  });
  const events: GameEvent[] = [];

  while (true) {
    const currentCity = nextState.cities.find((candidate) => candidate.id === cityId);
    if (currentCity === undefined) break;
    const cityArea = tilesInRange(grid, currentCity.tile, CITY_RULES.radius);
    const ownedBeyondFirstRing = cityArea.reduce((count, index) => {
      const tile = nextState.map.tiles[index];
      if (tile === undefined) return count;
      return tile.owner === playerId && distance(grid, currentCity.tile, index) <= CITY_RULES.radius
        && distance(grid, currentCity.tile, index) > 1
        ? count + 1
        : count;
    }, 0);
    const cost = CITY_RULES.borderCost.base + CITY_RULES.borderCost.perTile * ownedBeyondFirstRing;
    if (currentCity.borderProgress < cost) break;
    const existingTerritory = new Set<TileIndex>(
      cityArea
        .filter((tile) => nextState.map.tiles[tile]?.owner === playerId),
    );
    const candidates = cityArea
      .filter((tile) => nextState.map.tiles[tile]?.owner === null)
      .filter((tile) => neighbors(grid, tile).some((neighbor) => existingTerritory.has(neighbor)))
      .map((tile) => ({ tile, score: yieldScore(currentCity, tileYield(nextState, tile)) }))
      .sort((a, b) => b.score - a.score || a.tile - b.tile);
    const selected = candidates[0];
    if (selected === undefined) break;
    nextState = produce(nextState, (draft) => {
      const target = draft.cities.find((candidate) => candidate.id === cityId);
      const tile = draft.map.tiles[selected.tile];
      if (target !== undefined) target.borderProgress -= cost;
      if (tile !== undefined && tile.owner === null) tile.owner = playerId;
    });
    events.push({ type: 'TerritoryExpanded', player: playerId, cityId, tile: selected.tile });
  }
  return { state: nextState, events };
}
