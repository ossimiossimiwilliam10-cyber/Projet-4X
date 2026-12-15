import type { CityId, Command, GameState, ProductionItem, TileIndex, Unit } from '../contract';
import { distance, neighbors, tilesInRange } from '../hex';
import { workOptions, workedTilesForCities } from '../cities';
import { findPath } from '../pathfinding';
import { AI_RULES } from '../rules/ai';
import { CITY_RULES } from '../rules/cities';
import { IMPROVEMENT_RULES } from '../rules/works';
import { landYield } from '../rules/yields';
import { tileMoveCost } from '../rules/terrain';
import { UNIT_RULES } from '../rules/units';

function chooseScoutOrder(state: GameState, unit: Unit): Command {
  const player = state.players[unit.owner];
  if (player === undefined) return { type: 'SkipUnit', unitId: unit.id };
  const grid = { width: state.map.width, height: state.map.height };
  const frontiers = player.visibility
    .map((visibility, tile) => ({ visibility, tile }))
    .filter(({ visibility, tile }) => visibility > 0 && tile !== unit.tile
      && neighbors(grid, tile).some((neighbor) => player.visibility[neighbor] === 0))
    .map(({ tile }) => tile)
    .sort((a, b) => distance(grid, unit.tile, a) - distance(grid, unit.tile, b) || a - b)
    .slice(0, AI_RULES.scoutFrontierCandidates);

  let best: { tile: TileIndex; turns: number; steps: number } | null = null;
  for (const tile of frontiers) {
    const plan = findPath(state, unit, tile);
    if (plan === null) continue;
    const candidate = { tile, turns: plan.turns, steps: plan.tiles.length };
    if (best === null || candidate.turns < best.turns
      || candidate.turns === best.turns && (candidate.steps < best.steps
        || candidate.steps === best.steps && candidate.tile < best.tile)) best = candidate;
  }
  return best === null
    ? { type: 'SkipUnit', unitId: unit.id }
    : { type: 'MoveUnit', unitId: unit.id, to: best.tile };
}

function settlementScore(state: GameState, playerId: number, tile: TileIndex): number {
  const player = state.players[playerId];
  const grid = { width: state.map.width, height: state.map.height };
  const weights = AI_RULES.siteYieldWeights;
  return tilesInRange(grid, tile, CITY_RULES.radius)
    .filter((index) => player !== undefined && (player.visibility[index] ?? 0) > 0)
    .reduce((score, index) => {
      const ground = state.map.tiles[index];
      if (ground === undefined) return score;
      const yieldValue = landYield(ground);
      return score + yieldValue.food * weights.food + yieldValue.production * weights.production;
    }, 0);
}

function chooseSettlerOrder(state: GameState, unit: Unit): Command {
  const player = state.players[unit.owner];
  if (player === undefined) return { type: 'SkipUnit', unitId: unit.id };
  const grid = { width: state.map.width, height: state.map.height };
  const knownCities = state.cities.filter((city) => {
    const visibility = player.visibility[city.tile];
    return city.owner === unit.owner || visibility !== undefined && visibility > 0;
  });
  const candidates = player.visibility
    .map((visibility, tile) => ({ visibility, tile }))
    .filter(({ visibility, tile }) => {
      const ground = state.map.tiles[tile];
      return visibility > 0 && ground !== undefined
        && tileMoveCost(ground.terrain, ground.relief, ground.vegetation) !== Number.POSITIVE_INFINITY
        && distance(grid, unit.tile, tile) <= AI_RULES.settlerSearchDistance
        && knownCities.every((city) => distance(grid, city.tile, tile) > 3);
    })
    .map(({ tile }) => ({ tile, score: settlementScore(state, unit.owner, tile) }))
    .filter(({ score }) => score >= AI_RULES.minimumSiteYield)
    .sort((a, b) => b.score - a.score || distance(grid, unit.tile, a.tile) - distance(grid, unit.tile, b.tile) || a.tile - b.tile)
    .slice(0, AI_RULES.settlerSiteCandidates);

  let best: { tile: TileIndex; score: number; turns: number; steps: number } | null = null;
  for (const candidate of candidates) {
    const plan = findPath(state, unit, candidate.tile);
    if (plan === null || plan.turns > AI_RULES.settlerMaxTurns) continue;
    const option = { ...candidate, turns: plan.turns, steps: plan.tiles.length };
    if (best === null || option.score > best.score
      || option.score === best.score && (option.turns < best.turns
        || option.turns === best.turns && (option.steps < best.steps
          || option.steps === best.steps && option.tile < best.tile))) best = option;
  }
  if (best === null) return { type: 'SkipUnit', unitId: unit.id };
  if (best.tile === unit.tile) return { type: 'FoundCity', unitId: unit.id };
  return { type: 'MoveUnit', unitId: unit.id, to: best.tile };
}

function preferredWork(state: GameState, tileIndex: TileIndex): 'farm' | 'mine' | null {
  const tile = state.map.tiles[tileIndex];
  if (tile === undefined) return null;
  const preferred = tile.relief === 'hills' ? 'mine' : 'farm';
  const rule = IMPROVEMENT_RULES[preferred];
  return rule.terrains.includes(tile.terrain) && rule.reliefs.includes(tile.relief) ? preferred : null;
}

function workerTargets(state: GameState, unit: Unit): Array<{ tile: TileIndex; score: number }> {
  const player = state.players[unit.owner];
  if (player === undefined) return [];
  const allocations = workedTilesForCities(state);
  const worked = new Set<TileIndex>();
  for (const city of state.cities) {
    if (city.owner !== unit.owner) continue;
    for (const tile of allocations[city.id] ?? []) worked.add(tile);
  }
  const reserved = new Set(state.units
    .filter((other) => other.owner === unit.owner && other.id !== unit.id
      && (other.work !== null || other.destination !== null))
    .flatMap((other) => [other.tile, other.destination].filter((tile): tile is TileIndex => tile !== null)));
  return [...worked]
    .filter((tileIndex) => {
      const tile = state.map.tiles[tileIndex];
      return player.visibility[tileIndex] !== 0 && tile?.owner === unit.owner
        && !state.cities.some((city) => city.tile === tileIndex)
        && !reserved.has(tileIndex);
    })
    .map((tileIndex) => {
      const tile = state.map.tiles[tileIndex];
      const improvement = preferredWork(state, tileIndex);
      if (tile === undefined || improvement === null) return null;
      if (tile.vegetation !== 'none') return { tile: tileIndex, score: improvement === 'mine' ? 3 : 2 };
      if (tile.improvement === improvement) return null;
      const current = landYield(tile);
      const improvementYield = improvement === 'mine' ? 2 : 1;
      const score = improvement === 'mine' ? 3 : current.food < 2 ? 2 : 1;
      return { tile: tileIndex, score: score + improvementYield / 10 };
    })
    .filter((candidate): candidate is { tile: TileIndex; score: number } => candidate !== null)
    .sort((a, b) => b.score - a.score || a.tile - b.tile);
}

function chooseWorkerOrder(state: GameState, unit: Unit): Command {
  let best: { tile: TileIndex; score: number; turns: number; steps: number } | null = null;
  const grid = { width: state.map.width, height: state.map.height };
  const nearest = workerTargets(state, unit)
    .sort((a, b) => distance(grid, unit.tile, a.tile) - distance(grid, unit.tile, b.tile) || b.score - a.score || a.tile - b.tile)
    .slice(0, AI_RULES.workerTargetCandidates);
  for (const target of nearest) {
    const plan = findPath(state, unit, target.tile);
    if (plan === null) continue;
    const candidate = { ...target, turns: plan.turns, steps: plan.tiles.length };
    if (best === null || candidate.turns < best.turns
      || candidate.turns === best.turns && (candidate.score > best.score
        || candidate.score === best.score && (candidate.steps < best.steps
          || candidate.steps === best.steps && candidate.tile < best.tile))) best = candidate;
  }
  if (best === null) return { type: 'SkipUnit', unitId: unit.id };
  if (best.tile !== unit.tile) return { type: 'MoveUnit', unitId: unit.id, to: best.tile };
  const options = workOptions(state, unit.id);
  const desired = preferredWork(state, best.tile);
  const work = options.find((option) => option.work === 'clear')
    ?? options.find((option) => option.work === desired)
    ?? options[0];
  return work === undefined
    ? { type: 'SkipUnit', unitId: unit.id }
    : { type: 'StartWork', unitId: unit.id, work: work.work };
}

export function chooseAiCommand(state: GameState, unit: Unit): Command {
  if (unit.type === 'settlers') return chooseSettlerOrder(state, unit);
  if (unit.type === 'scout') return chooseScoutOrder(state, unit);
  if (unit.type === 'workers') return chooseWorkerOrder(state, unit);
  return { type: 'SkipUnit', unitId: unit.id };
}

function unitCount(state: GameState, playerId: number, unitType: Unit['type']): number {
  return state.units.filter((unit) => unit.owner === playerId && unit.type === unitType).length;
}

function productionCount(state: GameState, playerId: number, item: ProductionItem): number {
  return state.cities.filter((city) => city.owner === playerId && city.producing !== null
    && city.producing.kind === item.kind
    && (item.kind === 'unit'
      ? city.producing.kind === 'unit' && city.producing.unitType === item.unitType
      : city.producing.kind === 'building' && city.producing.building === item.building)).length;
}

function availableProduction(state: GameState, cityId: CityId, item: ProductionItem): boolean {
  const options = state.cities.find((city) => city.id === cityId);
  if (options === undefined) return false;
  if (item.kind === 'building') return !options.buildings.includes(item.building);
  return UNIT_RULES[item.unitType] !== undefined;
}

export function chooseAiCityCommand(state: GameState, cityId: CityId): Command {
  const city = state.cities.find((candidate) => candidate.id === cityId);
  if (city === undefined) return { type: 'SetProduction', cityId, item: null };
  const playerId = city.owner;
  const cities = state.cities.filter((candidate) => candidate.owner === playerId);
  const settlers = unitCount(state, playerId, 'settlers') + productionCount(state, playerId, { kind: 'unit', unitType: 'settlers' });
  const workers = unitCount(state, playerId, 'workers') + productionCount(state, playerId, { kind: 'unit', unitType: 'workers' });
  const militia = unitCount(state, playerId, 'militia') + productionCount(state, playerId, { kind: 'unit', unitType: 'militia' });
  const cityHasPopulationToSpare = city.population > UNIT_RULES.settlers.populationCost;
  let item: ProductionItem | null = null;

  if (cities.length + settlers < AI_RULES.settlerCityTarget && cityHasPopulationToSpare) {
    item = { kind: 'unit', unitType: 'settlers' };
  } else if (workers < Math.ceil(cities.length * AI_RULES.workersPerCity)) {
    item = { kind: 'unit', unitType: 'workers' };
  } else if (militia < cities.length * AI_RULES.militiaPerCity) {
    item = { kind: 'unit', unitType: 'militia' };
  } else if (!city.buildings.includes('granary')) {
    item = { kind: 'building', building: 'granary' };
  } else if (!city.buildings.includes('workshop')) {
    item = { kind: 'building', building: 'workshop' };
  }

  if (item !== null && !availableProduction(state, city.id, item)) item = null;
  return { type: 'SetProduction', cityId, item };
}
