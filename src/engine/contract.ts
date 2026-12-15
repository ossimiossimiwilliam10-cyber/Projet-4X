/**
 * The contract between the engine and the presentation (src/render, src/ui, src/app).
 *
 * Written by Claude, the project lead, before F1 and extended before F2, so that the engine and the
 * presentation can be built at the same time by two people. The engine implements `EngineApi` (src/engine/index.ts).
 * The presentation talks to the engine only through `EngineApi`, and reads the `GameState` it gets
 * back without ever writing it.
 *
 * Changing this file: adding a field, a type, a refusal reason or an event is fine. Renaming or
 * removing anything breaks the other side: that goes through Claude.
 *
 * Everything here is plain data (AGENTS.md): `JSON.stringify` saves a game as it is.
 */
import type { TileIndex } from './hex';
import type { RngState } from './rng';

export type { TileIndex } from './hex';

/** A player is its index in `GameState.players`. In F1, the human is always player 0. */
export type PlayerId = number;
export type UnitId = number;
export type CityId = number;

// ---------------------------------------------------------------------------------------------
// The map

/** The ground of a tile. 'ocean' and 'coast' are water; the others are land. */
export type Terrain = 'ocean' | 'coast' | 'grassland' | 'plains' | 'desert' | 'tundra' | 'snow';

/** The relief of a land tile; always 'flat' on water. */
export type Relief = 'flat' | 'hills' | 'mountains';

/** What grows on a land tile; always 'none' on water. */
export type Vegetation = 'none' | 'forest' | 'jungle' | 'marsh';

export interface Tile {
  terrain: Terrain;
  relief: Relief;
  vegetation: Vegetation;
  /** The player whose territory this tile is, or null. */
  owner: PlayerId | null;
  /** What workers built here (F2), or null. */
  improvement: Improvement | null;
}

/** What workers can build on a tile, and leave there (F2). */
export type Improvement = 'farm' | 'mine';

/** What workers can do on their tile: build an improvement, or clear its forest, jungle or marsh. */
export type Work = Improvement | 'clear';

/** What a tile gives the city that works it, each turn (F2). */
export interface Yield {
  food: number;
  production: number;
}

/** small: 60 × 38, standard: 84 × 54, large: 106 × 66. */
export type MapSize = 'small' | 'standard' | 'large';

/**
 * The world: a hexagonal grid as described in hex.ts (pointy-top, odd-r, wrapping east-west).
 * A map is plain data: a generated world and, in F7, the Earth will both be a `GameMap`.
 */
export interface GameMap {
  width: number;
  height: number;
  /** width × height tiles; tile (col, row) is at index row * width + col. */
  tiles: Tile[];
}

// ---------------------------------------------------------------------------------------------
// What each player knows

/** What a player knows of a tile. One number per tile keeps saved games small. */
export const Visibility = {
  /** Never seen: drawn black. */
  Unknown: 0,
  /** Seen before but not now: drawn darkened, without foreign units. */
  Explored: 1,
  /** Seen now, by one of the player's units or cities. */
  Visible: 2,
} as const;
export type Visibility = (typeof Visibility)[keyof typeof Visibility];

// ---------------------------------------------------------------------------------------------
// Players, units, cities

export interface Player {
  id: PlayerId;
  kind: 'human' | 'ai';
  /** Key of the player's people in the engine's table of peoples. */
  people: string;
  /** The people's name as William reads it: invented, in French. */
  peopleName: string;
  /** One value per tile, same index as the map: what this player knows of it. */
  visibility: Visibility[];
  /** Cities founded so far: the next one takes the next name in the people's list. */
  citiesFounded: number;
}

export type UnitType = 'settlers' | 'scout' | 'militia' | 'workers';

/** The rules of a unit type, from the engine's tables. */
export interface UnitTypeInfo {
  /** Movement points per turn. */
  moves: number;
  /** How far the unit sees, in tiles. */
  sight: number;
  /** It can found a city, and disappears doing so. */
  foundsCity: boolean;
  /** It can work tiles: build improvements, clear vegetation (F2). */
  doesWork: boolean;
  /** Production a city needs to make one (F2). */
  cost: number;
  /** Inhabitants the city loses when it makes one: settlers take people with them (F2). */
  populationCost: number;
}

/** A work under way: the unit stays on its tile until it is done. */
export interface WorkInProgress {
  work: Work;
  /** Turns of work left; at 0 the work is done. */
  turnsLeft: number;
}

export interface Unit {
  id: UnitId;
  type: UnitType;
  owner: PlayerId;
  tile: TileIndex;
  /** Movement points left this turn. */
  movesLeft: number;
  /** Where a move of several turns is heading; the unit goes on at the start of its owner's turns. */
  destination: TileIndex | null;
  /** Its owner chose "Passer" this turn: it waits for no order until the next turn. */
  skipped: boolean;
  /** The work it does on its tile (F2), or null. A working unit awaits no order; a new order ends the work. */
  work: WorkInProgress | null;
}

/** A building a city can have (F2). */
export type Building = 'granary' | 'workshop';

/** The rules of a building, from the engine's tables. */
export interface BuildingInfo {
  /** Production a city needs to build it. */
  cost: number;
  /** What it adds to the city's yield every turn. */
  yieldBonus: Yield;
}

/** What a city can make: a unit, which appears on the city's tile, or a building. */
export type ProductionItem =
  | { kind: 'unit'; unitType: UnitType }
  | { kind: 'building'; building: Building };

/** How a city chooses the tiles its inhabitants work. */
export type CityFocus = 'balanced' | 'food' | 'production';

export interface City {
  id: CityId;
  owner: PlayerId;
  name: string;
  tile: TileIndex;
  /** The turn it was founded. */
  founded: number;
  /** Its inhabitants, from 1. Each one works a tile and eats food (F2). */
  population: number;
  /** Food stored toward the next inhabitant. */
  foodStored: number;
  /** Production stored toward what it makes. It is kept when the city changes what it makes. */
  productionStored: number;
  /** What it makes, or null: the city then awaits an order. */
  producing: ProductionItem | null;
  /** Its buildings, in the order they were built. */
  buildings: Building[];
  /** How it chooses the tiles it works. */
  focus: CityFocus;
  /** Progress toward the next tile of its territory. */
  borderProgress: number;
}

// ---------------------------------------------------------------------------------------------
// The game

export interface GameState {
  /** Format version of the state: `deserialize` refuses another one, with a clear reason. */
  version: number;
  /** The seed the game was created with. */
  seed: number;
  /** The engine's random generator (rng.ts): it lives in the state, so a loaded game goes on alike. */
  rng: RngState;
  /** The current turn, from 1. */
  turn: number;
  /** Whose turn it is. In F1, between two calls to the engine, always the human (player 0). */
  currentPlayer: PlayerId;
  map: GameMap;
  players: Player[];
  units: Unit[];
  cities: City[];
  nextUnitId: UnitId;
  nextCityId: CityId;
}

// ---------------------------------------------------------------------------------------------
// Commands: the only way to change a game, for the human and the AIs alike

export type Command =
  /** Send a unit toward a tile, over several turns if needed. */
  | { type: 'MoveUnit'; unitId: UnitId; to: TileIndex }
  /** Found a city where the unit stands; the unit disappears. */
  | { type: 'FoundCity'; unitId: UnitId }
  /** Leave the unit alone for this turn ("Passer"). */
  | { type: 'SkipUnit'; unitId: UnitId }
  /** Workers start a work on their tile; it ends their movement for this turn (F2). */
  | { type: 'StartWork'; unitId: UnitId; work: Work }
  /** Choose what a city makes; null for nothing (F2). */
  | { type: 'SetProduction'; cityId: CityId; item: ProductionItem | null }
  /** Choose how a city picks the tiles it works (F2). */
  | { type: 'SetCityFocus'; cityId: CityId; focus: CityFocus }
  /** The player has finished: the AIs play, then a new turn begins. */
  | { type: 'EndTurn' };

/** Why the engine refused a command. The interface turns each reason into a French sentence. */
export type RefusalReason =
  /** It is not this player's turn. */
  | 'NotYourTurn'
  /** No unit has this id. */
  | 'UnknownUnit'
  /** The unit belongs to another player. */
  | 'NotYourUnit'
  /** The unit has no movement points left this turn. */
  | 'NoMovesLeft'
  /** The target is not a tile of the map. */
  | 'InvalidTile'
  /** No path the player knows of: water, mountains, unexplored tiles, foreign units in the way… */
  | 'Unreachable'
  /** A foreign unit stands on the target tile. */
  | 'TileOccupied'
  /** This unit type cannot found cities. */
  | 'CannotFoundCity'
  /** A city needs a tile of passable land. */
  | 'BadCitySite'
  /** Another city stands 3 tiles away or closer. */
  | 'TooCloseToCity'
  /** No city has this id (F2). */
  | 'UnknownCity'
  /** The city belongs to another player. */
  | 'NotYourCity'
  /** The city cannot make this: a building it already has. */
  | 'CannotProduce'
  /** This unit type cannot work tiles. */
  | 'CannotWork'
  /** This work cannot be done on this tile: wrong ground, already built, nothing to clear… */
  | 'BadWorkSite'
  /** Workers only work tiles of their own territory. */
  | 'NotYourTerritory';

/** What happened, for the interface (and, later, the sound). */
export type GameEvent =
  /** A unit moved; `path` lists the tiles it entered, in order. */
  | { type: 'UnitMoved'; player: PlayerId; unitId: UnitId; path: TileIndex[] }
  /** A city was founded; the settlers who founded it are gone. */
  | { type: 'CityFounded'; player: PlayerId; cityId: CityId }
  /** A unit was told to wait this turn. */
  | { type: 'UnitSkipped'; player: PlayerId; unitId: UnitId }
  /** A move of several turns stopped before arriving, its way blocked: the unit awaits orders. */
  | { type: 'MoveInterrupted'; player: PlayerId; unitId: UnitId }
  /** A new turn begins for everyone. */
  | { type: 'TurnStarted'; turn: number }
  /** A city has one more inhabitant (F2). */
  | { type: 'CityGrew'; player: PlayerId; cityId: CityId; population: number }
  /** A city ran out of food and lost an inhabitant. */
  | { type: 'CityStarved'; player: PlayerId; cityId: CityId; population: number }
  /** A city finished what it was making; `unitId` is the unit it made, if any. It now awaits an order. */
  | { type: 'ProductionCompleted'; player: PlayerId; cityId: CityId; item: ProductionItem; unitId: UnitId | null }
  /** A city's territory took one more tile. */
  | { type: 'TerritoryExpanded'; player: PlayerId; cityId: CityId; tile: TileIndex }
  /** Workers finished their work; they await orders again. */
  | { type: 'WorkCompleted'; player: PlayerId; unitId: UnitId; tile: TileIndex; work: Work };

export type CommandResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; reason: RefusalReason };

export type LoadResult =
  | { ok: true; state: GameState }
  /** Not a saved game of this game, or a damaged one. */
  | { ok: false; reason: 'Unreadable' }
  /** A saved game of another format version. */
  | { ok: false; reason: 'WrongVersion'; found: number; expected: number };

// ---------------------------------------------------------------------------------------------
// What the presentation may ask

/** A planned move, for the interface to draw. */
export interface PathPlan {
  /** The tiles the unit will enter, in order, ending with the destination. */
  tiles: TileIndex[];
  /** For each tile of `tiles`, the turn the unit gets there: 1 = this turn, 2 = the next one… */
  turnAt: number[];
  /** Turns needed to arrive: the last value of `turnAt`. */
  turns: number;
}

/** Everything the city panel shows about one city (F2). */
export interface CityReport {
  cityId: CityId;
  /** The tiles it works this turn: its own tile first, then one per inhabitant. */
  workedTiles: TileIndex[];
  /** The tiles it could work: its own territory within 2 tiles of it, its own tile included. */
  workableTiles: TileIndex[];
  /** All it gathers each turn: its worked tiles, plus its buildings. */
  yield: Yield;
  /** Food its inhabitants eat each turn. */
  foodEaten: number;
  /** `yield.food - foodEaten`: above 0 the city grows, below 0 it starves. */
  foodSurplus: number;
  /** The food stock at which the city gains its next inhabitant: the threshold, not what is left. */
  foodToGrow: number;
  /** Turns until the next inhabitant; null if the surplus is 0 or less. */
  turnsToGrow: number | null;
  /** Turns until it loses an inhabitant to hunger; null if it does not starve. */
  turnsToStarve: number | null;
  /** Cost of what it makes; null if it makes nothing. */
  productionCost: number | null;
  /** Turns until it finishes; null if it makes nothing, produces nothing or is blocked. */
  turnsToComplete: number | null;
  /** Why it cannot finish now, or null: settlers need an inhabitant to spare. */
  blocked: 'NeedsPopulation' | null;
}

/** Something a city can make now, for the production list (F2). */
export interface ProductionOption {
  item: ProductionItem;
  cost: number;
  /** Turns it would take with what the city produces now; null if it produces nothing. */
  turns: number | null;
}

/** A work some workers can start on their tile now (F2). */
export interface WorkOption {
  work: Work;
  /** Turns of work it takes on this tile. */
  turns: number;
}

export interface NewGameOptions {
  seed: number;
  mapSize: MapSize;
  /** Number of AI opponents, from 1 to 4. */
  opponents: number;
  /** Share of land tiles, 0.3 by default. */
  landRatio?: number;
}

/**
 * Everything the presentation may ask the engine. Every function is pure: it never changes the
 * state it receives and returns new data. Same state and same arguments, same answer.
 */
export interface EngineApi {
  /** A new game: the map, the players (the human is player 0) and their first units. */
  newGame(options: NewGameOptions): GameState;
  /**
   * Applies a player's command, or refuses it. `EndTurn` lets every AI play, starts the next turn
   * and returns when it is the human's turn again; its events include what the AIs did.
   */
  applyCommand(state: GameState, playerId: PlayerId, command: Command): CommandResult;
  /** The tiles the unit can reach this turn, with the movement points it has left. */
  reachableTiles(state: GameState, unitId: UnitId): TileIndex[];
  /** The path the unit would take to a tile, with what its owner knows of the map; null if none. */
  findPath(state: GameState, unitId: UnitId, to: TileIndex): PathPlan | null;
  /** The orders this unit can take now, moves apart: 'FoundCity', 'StartWork', 'SkipUnit'. */
  legalCommands(state: GameState, unitId: UnitId): Command[];
  /** The player's units still waiting for an order this turn, always in the same order (Tab). */
  unitsAwaitingOrders(state: GameState, playerId: PlayerId): UnitId[];
  /** The rules of a unit type. */
  unitTypeInfo(type: UnitType): UnitTypeInfo;
  /** The rules of a building (F2). */
  buildingInfo(building: Building): BuildingInfo;
  /** What a tile gives its city each turn, its improvement counted, and the city bonus on a city's own tile (F2). */
  tileYield(state: GameState, tile: TileIndex): Yield;
  /** Everything the city panel shows about a city; null if no city has this id (F2). */
  cityReport(state: GameState, cityId: CityId): CityReport | null;
  /** What the city can make now, cheapest first (F2). */
  productionOptions(state: GameState, cityId: CityId): ProductionOption[];
  /** The player's cities that make nothing, always in the same order (F2). */
  citiesAwaitingOrders(state: GameState, playerId: PlayerId): CityId[];
  /** The works these workers can start on their tile now, with the turns each takes (F2). */
  workOptions(state: GameState, unitId: UnitId): WorkOption[];
  /** The whole game as text (JSON). */
  serialize(state: GameState): string;
  /** Reads a saved game back; `deserialize(serialize(state))` gives the same state. */
  deserialize(text: string): LoadResult;
}
