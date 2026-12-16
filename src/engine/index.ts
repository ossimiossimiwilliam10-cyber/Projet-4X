import type { EngineApi } from './contract';
import { applyCommand, findPathForUnit, legalCommands, reachableTiles, unitsAwaitingOrders } from './commands';
import { newGame } from './state';
import { deserialize, serialize } from './save/index';
import { unitTypeInfo } from './rules/units';
import { buildingInfo } from './rules/buildings';
import { cityReport, citiesAwaitingOrders, productionOptions, tileYield, workOptions } from './cities';

/** The life (F3): what the screen of a life calls. `engine` stays the F2 world's, which grows the decor. */
export { lifeEngine } from './life';

export const engine: EngineApi = {
  newGame,
  applyCommand,
  reachableTiles,
  findPath: findPathForUnit,
  legalCommands,
  unitsAwaitingOrders,
  unitTypeInfo,
  buildingInfo,
  tileYield,
  cityReport,
  productionOptions,
  citiesAwaitingOrders,
  workOptions,
  serialize,
  deserialize,
};

export type {
  Building,
  BuildingInfo,
  City,
  CityFocus,
  CityId,
  CityReport,
  Improvement,
  ProductionItem,
  ProductionOption,
  Work,
  WorkInProgress,
  WorkOption,
  Yield,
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
  // F3
  CalendarDate,
  Cap,
  CharacterChoice,
  ChronicleEntry,
  DeathCause,
  DecorGrowth,
  DomainId,
  EventKind,
  IllnessId,
  Kinship,
  LifeApi,
  LifeCommand,
  LifeEvent,
  LifeRefusal,
  LifeResult,
  NewLifeOptions,
  PerceivedState,
  PersonId,
  PersonView,
  Season,
  Sex,
  Span,
  Temperament,
  TemperamentAxis,
  TraitId,
} from './contract';
// A value as well as a type: the presentation reads `Visibility.Visible`.
export { Visibility } from './contract';
