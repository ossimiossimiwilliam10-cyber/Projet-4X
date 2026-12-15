import type { EngineApi } from './contract';
import { applyCommand, findPathForUnit, legalCommands, reachableTiles, unitsAwaitingOrders } from './commands';
import { newGame } from './state';
import { deserialize, serialize } from './save';
import { unitTypeInfo } from './rules/units';

export const engine: EngineApi = {
  newGame,
  applyCommand,
  reachableTiles,
  findPath: findPathForUnit,
  legalCommands,
  unitsAwaitingOrders,
  unitTypeInfo,
  serialize,
  deserialize,
};

export type {
  City,
  CityId,
  Command,
  CommandResult,
  GameEvent,
  EngineApi,
  GameMap,
  GameState,
  LoadResult,
  MapSize,
  NewGameOptions,
  PathPlan,
  Player,
  PlayerId,
  RefusalReason,
  Relief,
  Terrain,
  Tile,
  TileIndex,
  Unit,
  UnitId,
  UnitType,
  UnitTypeInfo,
  Vegetation,
} from './contract';
// A value as well as a type: the presentation reads `Visibility.Visible`.
export { Visibility } from './contract';
