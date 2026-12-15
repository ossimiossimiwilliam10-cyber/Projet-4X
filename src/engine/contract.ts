/**
 * The contract between the engine and the presentation (src/render, src/ui, src/app).
 *
 * Written by Claude, the project lead, before F1, so that the engine and the presentation can be
 * built at the same time by two people. The engine implements `EngineApi` (src/engine/index.ts).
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

export type UnitType = 'settlers' | 'scout' | 'militia';

/** The rules of a unit type, from the engine's tables. */
export interface UnitTypeInfo {
  /** Movement points per turn. */
  moves: number;
  /** How far the unit sees, in tiles. */
  sight: number;
  /** It can found a city, and disappears doing so. */
  foundsCity: boolean;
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
}

export interface City {
  id: CityId;
  owner: PlayerId;
  name: string;
  tile: TileIndex;
  /** The turn it was founded. */
  founded: number;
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
  | 'TooCloseToCity';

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
  | { type: 'TurnStarted'; turn: number };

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
  /** The orders this unit can take now, moves apart: 'FoundCity', 'SkipUnit'. */
  legalCommands(state: GameState, unitId: UnitId): Command[];
  /** The player's units still waiting for an order this turn, always in the same order (Tab). */
  unitsAwaitingOrders(state: GameState, playerId: PlayerId): UnitId[];
  /** The rules of a unit type. */
  unitTypeInfo(type: UnitType): UnitTypeInfo;
  /** The whole game as text (JSON). */
  serialize(state: GameState): string;
  /** Reads a saved game back; `deserialize(serialize(state))` gives the same state. */
  deserialize(text: string): LoadResult;
}
