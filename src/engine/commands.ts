import { produce } from 'immer';
import type {
  City,
  CityId,
  Command,
  CommandResult,
  GameEvent,
  GameState,
  PlayerId,
  RefusalReason,
  TileIndex,
  Unit,
  UnitId,
} from './contract';
import { Visibility } from './contract';
import { chooseAiCityCommand, chooseAiCommand } from './ai/basic';
import { distance, isTileIndex, tilesInRange } from './hex';
import { findPath, reachableTiles as getReachableTiles } from './pathfinding';
import { PEOPLES } from './rules/peoples';
import { tileMoveCost } from './rules/terrain';
import { unitTypeInfo } from './rules/units';
import { updatePlayerVisibility } from './fog';
import { advanceCities, citiesAwaitingOrders, newCityFields, workOptions } from './cities';
import { advanceWorkerWork } from './workers';

function refusal(reason: RefusalReason): CommandResult {
  return { ok: false, reason };
}

function moveUnit(state: GameState, unit: Unit, destination: TileIndex, plan: ReturnType<typeof findPath>): { state: GameState; events: GameEvent[] } {
  if (destination === unit.tile) return { state, events: [] };
  let nextState = produce(state, (draft) => {
    const moving = draft.units.find((candidate) => candidate.id === unit.id);
    if (moving !== undefined) {
      moving.destination = destination;
      moving.work = null;
    }
  });
  const movement = continueUnitMove(nextState, unit.id, plan ?? undefined);
  nextState = movement.state;
  return { state: updatePlayerVisibility(nextState, unit.owner), events: movement.events };
}

function continueUnitMove(state: GameState, unitId: UnitId, savedPlan?: ReturnType<typeof findPath>): { state: GameState; events: GameEvent[] } {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (unit === undefined || unit.destination === null) return { state, events: [] };
  const plan = savedPlan ?? findPath(state, unit, unit.destination);
  if (plan === null || plan.tiles.length === 0) {
    const stopped = produce(state, (draft) => {
      const moving = draft.units.find((candidate) => candidate.id === unitId);
      if (moving !== undefined) moving.destination = null;
    });
    return { state: stopped, events: [{ type: 'MoveInterrupted', player: unit.owner, unitId }] };
  }

  const entered: TileIndex[] = [];
  let interrupted = false;
  const nextState = produce(state, (draft) => {
    const moving = draft.units.find((candidate) => candidate.id === unitId);
    if (moving === undefined) return;
    for (const tileIndex of plan.tiles) {
      if (moving.movesLeft <= 0) break;
      const tile = draft.map.tiles[tileIndex];
      if (tile === undefined || draft.units.some((other) => other.owner !== moving.owner && other.tile === tileIndex)) {
        moving.destination = null;
        interrupted = true;
        break;
      }
      const cost = tileMoveCost(tile.terrain, tile.relief, tile.vegetation);
      if (!Number.isFinite(cost)) {
        moving.destination = null;
        interrupted = true;
        break;
      }
      moving.tile = tileIndex;
      moving.movesLeft = cost > moving.movesLeft ? 0 : moving.movesLeft - cost;
      entered.push(tileIndex);
    }
    if (moving.tile === moving.destination) moving.destination = null;
  });

  const events: GameEvent[] = [];
  if (entered.length > 0) events.push({ type: 'UnitMoved', player: unit.owner, unitId, path: entered });
  if (interrupted) events.push({ type: 'MoveInterrupted', player: unit.owner, unitId });
  return { state: nextState, events };
}

function canFoundAt(state: GameState, unit: Unit): RefusalReason | null {
  const tile = state.map.tiles[unit.tile];
  if (tile === undefined || tileMoveCost(tile.terrain, tile.relief, tile.vegetation) === Number.POSITIVE_INFINITY) return 'BadCitySite';
  const grid = { width: state.map.width, height: state.map.height };
  if (state.cities.some((city) => distance(grid, city.tile, unit.tile) <= 3)) return 'TooCloseToCity';
  return null;
}

function foundCity(state: GameState, unit: Unit): { state: GameState; event: GameEvent } {
  const player = state.players[unit.owner];
  if (player === undefined) throw new Error('Unit owner is missing');
  const people = PEOPLES.find((candidate) => candidate.id === player.people);
  const nameIndex = player.citiesFounded;
  const listedName = people?.cityNames[nameIndex];
  const name = listedName ?? `${player.peopleName} ${nameIndex + 1}`;
  const cityId = state.nextCityId;
  const city: City = { id: cityId, owner: unit.owner, name, tile: unit.tile, founded: state.turn, ...newCityFields() };
  const nextState = produce(state, (draft) => {
    draft.units = draft.units.filter((candidate) => candidate.id !== unit.id);
    draft.cities.push(city);
    draft.nextCityId++;
    const owner = draft.players[unit.owner];
    if (owner !== undefined) owner.citiesFounded++;
    for (const tileIndex of tilesInRange({ width: draft.map.width, height: draft.map.height }, unit.tile, 1)) {
      const tile = draft.map.tiles[tileIndex];
      if (tile !== undefined && tile.owner === null) tile.owner = unit.owner;
    }
  });
  return { state: updatePlayerVisibility(nextState, unit.owner), event: { type: 'CityFounded', player: unit.owner, cityId } };
}

type CityCommand = Extract<Command, { cityId: CityId }>;
type UnitCommand = Exclude<Command, { type: 'EndTurn' } | CityCommand>;

function applyCityOrder(state: GameState, playerId: PlayerId, command: CityCommand): CommandResult {
  const city = state.cities.find((candidate) => candidate.id === command.cityId);
  if (city === undefined) return refusal('UnknownCity');
  if (city.owner !== playerId) return refusal('NotYourCity');
  if (command.type === 'SetProduction') {
    const item = command.item;
    if (item !== null && item.kind === 'building' && city.buildings.includes(item.building)) return refusal('CannotProduce');
    const nextState = produce(state, (draft) => {
      const target = draft.cities.find((candidate) => candidate.id === city.id);
      if (target !== undefined) target.producing = item;
    });
    return { ok: true, state: nextState, events: [] };
  }
  const nextState = produce(state, (draft) => {
    const target = draft.cities.find((candidate) => candidate.id === city.id);
    if (target !== undefined) target.focus = command.focus;
  });
  return { ok: true, state: nextState, events: [] };
}

function applyOrder(state: GameState, playerId: PlayerId, command: UnitCommand): CommandResult {
  const unit = state.units.find((candidate) => candidate.id === command.unitId);
  if (unit === undefined) return refusal('UnknownUnit');
  if (unit.owner !== playerId) return refusal('NotYourUnit');
  if (unit.movesLeft <= 0 || unit.skipped || unit.destination !== null) return refusal('NoMovesLeft');

  if (command.type === 'SkipUnit') {
    const nextState = produce(state, (draft) => {
      const waiting = draft.units.find((candidate) => candidate.id === unit.id);
      if (waiting !== undefined) {
        waiting.skipped = true;
        waiting.movesLeft = 0;
        waiting.work = null;
      }
    });
    return { ok: true, state: updatePlayerVisibility(nextState, playerId), events: [{ type: 'UnitSkipped', player: playerId, unitId: unit.id }] };
  }

  if (command.type === 'MoveUnit') {
    if (!isTileIndex({ width: state.map.width, height: state.map.height }, command.to)) return refusal('InvalidTile');
    const visibility = state.players[playerId]?.visibility[command.to];
    if (state.units.some((other) => other.owner !== playerId && other.tile === command.to) && visibility === Visibility.Visible) {
      return refusal('TileOccupied');
    }
    const plan = findPath(state, unit, command.to);
    if (plan === null) return refusal('Unreachable');
    const moved = moveUnit(state, unit, command.to, plan);
    return { ok: true, state: moved.state, events: moved.events };
  }

  if (command.type === 'StartWork') {
    if (!unitTypeInfo(unit.type).doesWork) return refusal('CannotWork');
    const tile = state.map.tiles[unit.tile];
    if (tile?.owner !== playerId) return refusal('NotYourTerritory');
    const option = workOptions(state, unit.id).find((candidate) => candidate.work === command.work);
    if (option === undefined) return refusal('BadWorkSite');
    const nextState = produce(state, (draft) => {
      const worker = draft.units.find((candidate) => candidate.id === unit.id);
      if (worker !== undefined) {
        worker.work = { work: command.work, turnsLeft: option.turns };
        worker.movesLeft = 0;
        worker.destination = null;
      }
    });
    return { ok: true, state: updatePlayerVisibility(nextState, playerId), events: [] };
  }

  if (!unitTypeInfo(unit.type).foundsCity) return refusal('CannotFoundCity');
  const siteError = canFoundAt(state, unit);
  if (siteError !== null) return refusal(siteError);
  const founded = foundCity(state, unit);
  return { ok: true, state: founded.state, events: [founded.event] };
}

function beginPlayerTurn(state: GameState, playerId: PlayerId): { state: GameState; events: GameEvent[] } {
  let nextState = produce(state, (draft) => {
    draft.currentPlayer = playerId;
    for (const unit of draft.units) {
      if (unit.owner === playerId) {
        unit.movesLeft = unitTypeInfo(unit.type).moves;
        unit.skipped = false;
      }
    }
  });
  const events: GameEvent[] = [];
  const work = advanceWorkerWork(nextState, playerId);
  nextState = work.state;
  events.push(...work.events);
  const cities = advanceCities(nextState, playerId);
  nextState = cities.state;
  events.push(...cities.events);
  nextState = updatePlayerVisibility(nextState, playerId);
  const travelling = nextState.units.filter((unit) => unit.owner === playerId && unit.destination !== null).map((unit) => unit.id);
  for (const unitId of travelling) {
    const movement = continueUnitMove(nextState, unitId);
    nextState = updatePlayerVisibility(movement.state, playerId);
    events.push(...movement.events);
  }
  return { state: nextState, events };
}

/** The AI plays every order of `playerId` for this turn. Also grows the decor of a life (src/engine/life/decor.ts). */
export function runAiTurn(state: GameState, playerId: PlayerId): { state: GameState; events: GameEvent[] } {
  let nextState = state;
  const events: GameEvent[] = [];
  for (const cityId of citiesAwaitingOrders(nextState, playerId)) {
    const command = chooseAiCityCommand(nextState, cityId);
    const result = applyCommand(nextState, playerId, command);
    if (!result.ok) continue;
    nextState = result.state;
    events.push(...result.events);
  }
  while (true) {
    const unitId = nextState.units.find((unit) => unit.owner === playerId && unit.movesLeft > 0
      && !unit.skipped && unit.destination === null && unit.work === null)?.id;
    if (unitId === undefined) break;
    const unit = nextState.units.find((candidate) => candidate.id === unitId);
    if (unit === undefined) break;
    const command = chooseAiCommand(nextState, unit);
    let result = applyCommand(nextState, playerId, command);
    if (!result.ok) result = applyCommand(nextState, playerId, { type: 'SkipUnit', unitId });
    if (!result.ok) break;
    nextState = result.state;
    events.push(...result.events);
    if (result.events.some((event) => event.type === 'MoveInterrupted' && event.unitId === unitId)) {
      const skipped = applyCommand(nextState, playerId, { type: 'SkipUnit', unitId });
      if (skipped.ok) {
        nextState = skipped.state;
        events.push(...skipped.events);
      }
    }
  }
  return { state: nextState, events };
}

function endHumanTurn(state: GameState): CommandResult {
  let nextState = state;
  const events: GameEvent[] = [];
  for (let playerId = 1; playerId < state.players.length; playerId++) {
    const beginning = beginPlayerTurn(nextState, playerId);
    nextState = beginning.state;
    events.push(...beginning.events);
    const ai = runAiTurn(nextState, playerId);
    nextState = ai.state;
    events.push(...ai.events);
  }
  nextState = produce(nextState, (draft) => {
    draft.turn++;
  });
  events.push({ type: 'TurnStarted', turn: nextState.turn });
  const humanTurn = beginPlayerTurn(nextState, 0);
  nextState = humanTurn.state;
  events.push(...humanTurn.events);
  return { ok: true, state: nextState, events };
}

export function applyCommand(state: GameState, playerId: PlayerId, command: Command): CommandResult {
  if (state.currentPlayer !== playerId || state.players[playerId] === undefined) return refusal('NotYourTurn');
  if (command.type === 'EndTurn') return playerId === 0 ? endHumanTurn(state) : refusal('NotYourTurn');
  if (command.type === 'SetProduction' || command.type === 'SetCityFocus') return applyCityOrder(state, playerId, command);
  return applyOrder(state, playerId, command);
}

export function reachableTiles(state: GameState, unitId: UnitId): TileIndex[] {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  return unit === undefined ? [] : getReachableTiles(state, unit);
}

export function findPathForUnit(state: GameState, unitId: UnitId, destination: TileIndex) {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  return unit === undefined ? null : findPath(state, unit, destination);
}

export function legalCommands(state: GameState, unitId: UnitId): Command[] {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (unit === undefined || unit.movesLeft <= 0 || unit.skipped || unit.destination !== null) return [];
  const commands: Command[] = [];
  if (unitTypeInfo(unit.type).foundsCity && canFoundAt(state, unit) === null) commands.push({ type: 'FoundCity', unitId });
  commands.push(...workOptions(state, unitId).map((option) => ({ type: 'StartWork' as const, unitId, work: option.work })));
  commands.push({ type: 'SkipUnit', unitId });
  return commands;
}

export function unitsAwaitingOrders(state: GameState, playerId: PlayerId): UnitId[] {
  return state.units
    .filter((unit) => unit.owner === playerId && unit.movesLeft > 0 && !unit.skipped && unit.destination === null && unit.work === null)
    .map((unit) => unit.id);
}
