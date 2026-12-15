import { produce } from 'immer';
import type {
  City,
  Command,
  CommandResult,
  EngineApi,
  GameEvent,
  GameMap,
  GameState,
  LoadResult,
  MapSize,
  NewGameOptions,
  PathPlan,
  Player,
  PlayerId,
  Relief,
  Terrain,
  Tile,
  TileIndex,
  Unit,
  UnitId,
  UnitType,
  UnitTypeInfo,
  Vegetation,
} from '../engine/contract';
import { Visibility } from '../engine/contract';
import { distance, isTileIndex, neighbors, tilesInRange } from '../engine/hex';
import { createRng, nextFloat, type RngState } from '../engine/rng';

const STATE_VERSION = 1;
const CITY_SIGHT = 2;
const MIN_CITY_DISTANCE = 4;

const MAP_DIMENSIONS: Record<MapSize, { width: number; height: number }> = {
  small: { width: 60, height: 38 },
  standard: { width: 84, height: 54 },
  large: { width: 106, height: 66 },
};

const UNIT_RULES: Record<UnitType, UnitTypeInfo> = {
  settlers: { moves: 2, sight: 2, foundsCity: true },
  scout: { moves: 3, sight: 3, foundsCity: false },
  militia: { moves: 2, sight: 2, foundsCity: false },
};

interface PeopleDefinition {
  key: string;
  name: string;
  cities: readonly string[];
}

const PEOPLES: readonly PeopleDefinition[] = [
  {
    key: 'valorie',
    name: 'Peuple de Valorie',
    cities: [
      'Valbourg',
      'Hauterive',
      'Clairmont',
      'Verfeuil',
      'Rochebrune',
      'Bellerive',
      'Pont-Royal',
      'Aiguevive',
    ],
  },
  {
    key: 'solenne',
    name: 'Cités de Solenne',
    cities: [
      'Solenne',
      'Aubeclaire',
      'Méridienne',
      'Port-Serein',
      'Vermeille',
      'Héliodore',
      'Côte-Dorée',
      'Beausoleil',
    ],
  },
  {
    key: 'nordal',
    name: 'Clans du Nordal',
    cities: [
      'Givrefort',
      'Brumecôte',
      'Froidval',
      'Cap-Blanc',
      'Pinède',
      'Haut-Fjord',
      'Roc-Gris',
      'Neigebourg',
    ],
  },
  {
    key: 'sablis',
    name: 'Royaume de Sablis',
    cities: [
      'Sablière',
      'Oasis-Haute',
      'Dunevive',
      'Ambreville',
      'Soleil-Levant',
      'Mirage',
      'Puits-Clair',
      'Sirocco',
    ],
  },
  {
    key: 'sylvare',
    name: 'Ligue de Sylvare',
    cities: [
      'Sylvane',
      'Chênaie',
      'Valvert',
      'Lisière',
      'Mousseclaire',
      'Ormeaux',
      'Ruisseau-Vert',
      'Feuillantine',
    ],
  },
];

function tileMoveCost(tile: Tile): number | null {
  if (tile.terrain === 'ocean' || tile.terrain === 'coast' || tile.relief === 'mountains') {
    return null;
  }
  const base = tile.relief === 'hills' ? 2 : 1;
  const veg = tile.vegetation === 'none' ? 0 : 1;
  return base + veg;
}

function isPassableLand(tile: Tile | undefined): boolean {
  return tile !== undefined && tileMoveCost(tile) !== null;
}

interface Harmonic {
  freqX: number;
  freqY: number;
  phaseX: number;
  phaseY: number;
  amp: number;
}

function makeHarmonics(rng: RngState, count: number): [Harmonic[], RngState] {
  let state = rng;
  const list: Harmonic[] = [];
  for (let i = 0; i < count; i++) {
    const [p1, s1] = nextFloat(state);
    const [p2, s2] = nextFloat(s1);
    const [fy, s3] = nextFloat(s2);
    state = s3;
    const freqX = i + 1;
    const freqY = 1 + i * 0.85 + fy * 0.6;
    list.push({
      freqX,
      freqY,
      phaseX: p1 * Math.PI * 2,
      phaseY: p2 * Math.PI * 2,
      amp: 1 / (i + 1),
    });
  }
  return [list, state];
}

function evalCylindricalNoise(
  harmonics: readonly Harmonic[],
  col: number,
  row: number,
  width: number,
  height: number,
): number {
  const angleX = (col / width) * Math.PI * 2;
  const normY = row / Math.max(1, height - 1);
  let sum = 0;
  let totalAmp = 0;
  for (const h of harmonics) {
    const waveX = Math.cos(angleX * h.freqX + h.phaseX);
    const waveY = Math.sin(normY * Math.PI * h.freqY + h.phaseY);
    const cross = Math.sin(angleX * (h.freqX + 1) - normY * Math.PI * h.freqY + h.phaseX * 0.7);
    sum += (waveX * waveY * 0.7 + cross * 0.3) * h.amp;
    totalAmp += h.amp;
  }
  return totalAmp > 0 ? sum / totalAmp : 0;
}

function generateDemoMap(
  mapSize: MapSize,
  landRatio: number,
  rngIn: RngState,
): [GameMap, RngState] {
  const { width, height } = MAP_DIMENSIONS[mapSize];
  const total = width * height;
  const [elevHarmonics, r1] = makeHarmonics(rngIn, 5);
  const [moistHarmonics, r2] = makeHarmonics(r1, 4);
  const [roughHarmonics, rngOut] = makeHarmonics(r2, 4);

  const elevations = new Array<number>(total);
  const moistures = new Array<number>(total);
  const roughness = new Array<number>(total);

  for (let row = 0; row < height; row++) {
    const lat = Math.abs((row / Math.max(1, height - 1)) * 2 - 1);
    const polarDrop = lat > 0.88 ? (lat - 0.88) * 1.8 : 0;
    for (let col = 0; col < width; col++) {
      const idx = row * width + col;
      elevations[idx] =
        evalCylindricalNoise(elevHarmonics, col, row, width, height) - polarDrop;
      moistures[idx] = evalCylindricalNoise(moistHarmonics, col, row, width, height);
      roughness[idx] = evalCylindricalNoise(roughHarmonics, col, row, width, height);
    }
  }

  const sorted = [...elevations].sort((a, b) => a - b);
  const clampedRatio = Math.min(0.75, Math.max(0.15, landRatio));
  const thresholdIdx = Math.min(
    total - 1,
    Math.max(0, Math.floor(total * (1 - clampedRatio))),
  );
  const seaLevel = sorted[thresholdIdx] ?? 0;

  const isLand = elevations.map((e) => e >= seaLevel);
  const grid = { width, height };
  const tiles: Tile[] = new Array<Tile>(total);

  for (let row = 0; row < height; row++) {
    const lat = Math.abs((row / Math.max(1, height - 1)) * 2 - 1);
    for (let col = 0; col < width; col++) {
      const idx = row * width + col;
      if (!isLand[idx]) {
        const adjLand = neighbors(grid, idx).some((n) => isLand[n] === true);
        tiles[idx] = {
          terrain: adjLand ? 'coast' : 'ocean',
          relief: 'flat',
          vegetation: 'none',
          owner: null,
        };
        continue;
      }

      const elevAboveSea = (elevations[idx] ?? 0) - seaLevel;
      const moist = moistures[idx] ?? 0;
      const rough = roughness[idx] ?? 0;

      let terrain: Terrain;
      if (lat > 0.82) {
        terrain = 'snow';
      } else if (lat > 0.66) {
        terrain = moist > 0.25 && lat > 0.75 ? 'snow' : 'tundra';
      } else if (lat < 0.34 && moist < -0.12) {
        terrain = 'desert';
      } else if (moist < 0.02) {
        terrain = 'plains';
      } else {
        terrain = 'grassland';
      }

      let relief: Relief = 'flat';
      if (elevAboveSea > 0.34 || rough > 0.46) {
        relief = 'mountains';
      } else if (elevAboveSea > 0.17 || rough > 0.18) {
        relief = 'hills';
      }

      let vegetation: Vegetation = 'none';
      if (relief !== 'mountains' && terrain !== 'snow' && terrain !== 'desert') {
        if (relief === 'flat' && moist > 0.32 && (terrain === 'grassland' || terrain === 'tundra')) {
          vegetation = 'marsh';
        } else if (lat < 0.28 && moist > 0.08 && terrain === 'grassland') {
          vegetation = 'jungle';
        } else if (moist > 0.05) {
          vegetation = 'forest';
        }
      }

      tiles[idx] = {
        terrain,
        relief,
        vegetation,
        owner: null,
      };
    }
  }

  return [{ width, height, tiles }, rngOut];
}

function pickStartingTiles(map: GameMap, count: number, rngIn: RngState): [TileIndex[], RngState] {
  let rng = rngIn;
  const candidates: TileIndex[] = [];
  for (let i = 0; i < map.tiles.length; i++) {
    const tile = map.tiles[i];
    if (!isPassableLand(tile)) continue;
    const passableNeighbors = neighbors(map, i).filter((n) => isPassableLand(map.tiles[n])).length;
    if (passableNeighbors >= 3) {
      candidates.push(i);
    }
  }

  if (candidates.length === 0) {
    for (let i = 0; i < map.tiles.length; i++) {
      if (isPassableLand(map.tiles[i])) candidates.push(i);
    }
  }

  if (candidates.length === 0) {
    // Fallback: force tile 0 to grassland so a game is always playable
    map.tiles[0] = { terrain: 'grassland', relief: 'flat', vegetation: 'none', owner: null };
    candidates.push(0);
  }

  const chosen: TileIndex[] = [];
  const [firstRoll, nextRng] = nextFloat(rng);
  rng = nextRng;
  const firstIdx = candidates[Math.floor(firstRoll * candidates.length)] ?? candidates[0]!;
  chosen.push(firstIdx);

  while (chosen.length < count) {
    let bestTile = candidates[0]!;
    let bestMinDist = -1;
    for (const candidate of candidates) {
      if (chosen.includes(candidate)) continue;
      let minDist = Infinity;
      for (const existing of chosen) {
        const d = distance(map, candidate, existing);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestTile = candidate;
      }
    }
    chosen.push(bestTile);
  }

  return [chosen, rng];
}

function shufflePeoples(rngIn: RngState): [PeopleDefinition[], RngState] {
  let rng = rngIn;
  const copy = [...PEOPLES];
  for (let i = copy.length - 1; i > 0; i--) {
    const [roll, next] = nextFloat(rng);
    rng = next;
    const j = Math.floor(roll * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return [copy, rng];
}

function recomputePlayerVisibility(
  map: GameMap,
  units: readonly Unit[],
  cities: readonly City[],
  player: Player,
): void {
  for (let i = 0; i < player.visibility.length; i++) {
    if (player.visibility[i] === Visibility.Visible) {
      player.visibility[i] = Visibility.Explored;
    }
  }

  for (const unit of units) {
    if (unit.owner !== player.id) continue;
    const sight = UNIT_RULES[unit.type].sight;
    for (const tileIdx of tilesInRange(map, unit.tile, sight)) {
      player.visibility[tileIdx] = Visibility.Visible;
    }
  }

  for (const city of cities) {
    if (city.owner !== player.id) continue;
    for (const tileIdx of tilesInRange(map, city.tile, CITY_SIGHT)) {
      player.visibility[tileIdx] = Visibility.Visible;
    }
  }
}

function isBlockedByVisibleForeigner(
  state: GameState,
  viewerId: PlayerId,
  tileIdx: TileIndex,
): boolean {
  const vis = state.players[viewerId]?.visibility[tileIdx] ?? Visibility.Unknown;
  if (vis !== Visibility.Visible) return false;
  for (const u of state.units) {
    if (u.tile === tileIdx && u.owner !== viewerId) return true;
  }
  for (const c of state.cities) {
    if (c.tile === tileIdx && c.owner !== viewerId) return true;
  }
  return false;
}

function hasAnyForeigner(state: GameState, ownerId: PlayerId, tileIdx: TileIndex): boolean {
  for (const u of state.units) {
    if (u.tile === tileIdx && u.owner !== ownerId) return true;
  }
  for (const c of state.cities) {
    if (c.tile === tileIdx && c.owner !== ownerId) return true;
  }
  return false;
}

function canFoundCityAt(state: GameState, tileIdx: TileIndex): 'ok' | 'BadCitySite' | 'TooCloseToCity' {
  const tile = state.map.tiles[tileIdx];
  if (!isPassableLand(tile)) return 'BadCitySite';
  for (const city of state.cities) {
    if (distance(state.map, city.tile, tileIdx) < MIN_CITY_DISTANCE) {
      return 'TooCloseToCity';
    }
  }
  return 'ok';
}

function nextCityName(peopleKey: string, citiesFounded: number): string {
  const def = PEOPLES.find((p) => p.key === peopleKey) ?? PEOPLES[0]!;
  const baseName = def.cities[citiesFounded % def.cities.length] ?? 'Cité';
  const cycle = Math.floor(citiesFounded / def.cities.length);
  return cycle === 0 ? baseName : `${baseName} ${cycle + 1}`;
}

function computeShortestTiles(
  state: GameState,
  unit: Unit,
  target: TileIndex,
): TileIndex[] | null {
  if (!isTileIndex(state.map, target) || target === unit.tile) return null;
  const player = state.players[unit.owner];
  if (!player) return null;

  const targetVis = player.visibility[target] ?? Visibility.Unknown;
  if (targetVis === Visibility.Unknown) return null;

  const targetTile = state.map.tiles[target];
  if (!targetTile || tileMoveCost(targetTile) === null) return null;
  if (isBlockedByVisibleForeigner(state, unit.owner, target)) return null;

  const total = state.map.width * state.map.height;
  const bestCost = new Float64Array(total);
  bestCost.fill(Infinity);
  const prev = new Int32Array(total);
  prev.fill(-1);
  const visited = new Uint8Array(total);

  bestCost[unit.tile] = 0;
  const queue: TileIndex[] = [unit.tile];

  while (queue.length > 0) {
    let bestIdxInQueue = 0;
    let minVal = bestCost[queue[0]!] ?? Infinity;
    for (let i = 1; i < queue.length; i++) {
      const candidateCost = bestCost[queue[i]!] ?? Infinity;
      if (candidateCost < minVal) {
        minVal = candidateCost;
        bestIdxInQueue = i;
      }
    }

    const current = queue[bestIdxInQueue]!;
    queue[bestIdxInQueue] = queue[queue.length - 1]!;
    queue.pop();

    if (visited[current] === 1) continue;
    visited[current] = 1;

    if (current === target) break;

    for (const next of neighbors(state.map, current)) {
      if (visited[next] === 1) continue;
      const vis = player.visibility[next] ?? Visibility.Unknown;
      if (vis === Visibility.Unknown) continue;
      const nextTile = state.map.tiles[next];
      if (!nextTile) continue;
      const stepCost = tileMoveCost(nextTile);
      if (stepCost === null) continue;
      if (isBlockedByVisibleForeigner(state, unit.owner, next)) continue;

      const candidate = (bestCost[current] ?? Infinity) + stepCost;
      if (candidate < (bestCost[next] ?? Infinity)) {
        bestCost[next] = candidate;
        prev[next] = current;
        queue.push(next);
      }
    }
  }

  if ((bestCost[target] ?? Infinity) === Infinity) return null;

  const reversed: TileIndex[] = [];
  let cursor = target;
  while (cursor !== unit.tile && cursor !== -1) {
    reversed.push(cursor);
    cursor = prev[cursor] ?? -1;
  }
  reversed.reverse();
  return reversed;
}

function advanceUnitAlongDestination(
  draft: GameState,
  unit: Unit,
  events: GameEvent[],
): void {
  if (unit.destination === null || unit.movesLeft <= 0) return;
  if (unit.tile === unit.destination) {
    unit.destination = null;
    return;
  }

  const steps = computeShortestTiles(draft, unit, unit.destination);
  if (!steps || steps.length === 0) {
    unit.destination = null;
    events.push({ type: 'MoveInterrupted', player: unit.owner, unitId: unit.id });
    return;
  }

  const entered: TileIndex[] = [];
  const ownerPlayer = draft.players[unit.owner];

  for (const stepTile of steps) {
    if (unit.movesLeft <= 0) break;
    if (hasAnyForeigner(draft, unit.owner, stepTile)) {
      unit.destination = null;
      if (entered.length > 0) {
        events.push({ type: 'UnitMoved', player: unit.owner, unitId: unit.id, path: [...entered] });
      }
      events.push({ type: 'MoveInterrupted', player: unit.owner, unitId: unit.id });
      return;
    }

    const tile = draft.map.tiles[stepTile];
    const cost = tile ? tileMoveCost(tile) : null;
    if (cost === null) {
      unit.destination = null;
      if (entered.length > 0) {
        events.push({ type: 'UnitMoved', player: unit.owner, unitId: unit.id, path: [...entered] });
      }
      events.push({ type: 'MoveInterrupted', player: unit.owner, unitId: unit.id });
      return;
    }

    unit.tile = stepTile;
    unit.movesLeft = Math.max(0, unit.movesLeft - cost);
    entered.push(stepTile);

    if (ownerPlayer) {
      recomputePlayerVisibility(draft.map, draft.units, draft.cities, ownerPlayer);
    }
  }

  if (entered.length > 0) {
    events.push({ type: 'UnitMoved', player: unit.owner, unitId: unit.id, path: entered });
  }
  if (unit.tile === unit.destination) {
    unit.destination = null;
  }
}

function playSimpleAiTurn(stateIn: GameState, aiId: PlayerId, events: GameEvent[]): GameState {
  let state = stateIn;
  const aiUnits = state.units.filter((u) => u.owner === aiId).map((u) => u.id);

  for (const unitId of aiUnits) {
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit || unit.movesLeft <= 0) continue;

    if (unit.type === 'settlers' && canFoundCityAt(state, unit.tile) === 'ok') {
      const res = applyCommandInternal(state, aiId, { type: 'FoundCity', unitId: unit.id });
      if (res.ok) {
        state = res.state;
        events.push(...res.events);
        continue;
      }
    }

    if (unit.type === 'scout' || unit.type === 'settlers') {
      const adj = neighbors(state.map, unit.tile).filter((n) => {
        const t = state.map.tiles[n];
        return isPassableLand(t) && !isBlockedByVisibleForeigner(state, aiId, n);
      });
      if (adj.length > 0) {
        const [roll, nextRng] = nextFloat(state.rng);
        state = produce(state, (draft) => {
          draft.rng = nextRng;
        });
        const target = adj[Math.floor(roll * adj.length)];
        if (target !== undefined) {
          const res = applyCommandInternal(state, aiId, {
            type: 'MoveUnit',
            unitId: unit.id,
            to: target,
          });
          if (res.ok) {
            state = res.state;
            events.push(...res.events);
            continue;
          }
        }
      }
    }

    const skipRes = applyCommandInternal(state, aiId, { type: 'SkipUnit', unitId: unit.id });
    if (skipRes.ok) {
      state = skipRes.state;
      events.push(...skipRes.events);
    }
  }

  return state;
}

function applyCommandInternal(
  state: GameState,
  playerId: PlayerId,
  command: Command,
): CommandResult {
  if (playerId !== state.currentPlayer) {
    return { ok: false, reason: 'NotYourTurn' };
  }

  switch (command.type) {
    case 'MoveUnit': {
      const unit = state.units.find((u) => u.id === command.unitId);
      if (!unit) return { ok: false, reason: 'UnknownUnit' };
      if (unit.owner !== playerId) return { ok: false, reason: 'NotYourUnit' };
      if (!isTileIndex(state.map, command.to)) return { ok: false, reason: 'InvalidTile' };
      if (unit.movesLeft <= 0) return { ok: false, reason: 'NoMovesLeft' };
      if (isBlockedByVisibleForeigner(state, playerId, command.to)) {
        return { ok: false, reason: 'TileOccupied' };
      }

      const steps = computeShortestTiles(state, unit, command.to);
      if (!steps || steps.length === 0) {
        return { ok: false, reason: 'Unreachable' };
      }

      const events: GameEvent[] = [];
      const nextState = produce(state, (draft) => {
        const draftUnit = draft.units.find((u) => u.id === command.unitId);
        if (!draftUnit) return;
        draftUnit.skipped = false;
        draftUnit.destination = command.to;
        advanceUnitAlongDestination(draft, draftUnit, events);
      });
      return { ok: true, state: nextState, events };
    }

    case 'FoundCity': {
      const unit = state.units.find((u) => u.id === command.unitId);
      if (!unit) return { ok: false, reason: 'UnknownUnit' };
      if (unit.owner !== playerId) return { ok: false, reason: 'NotYourUnit' };
      if (!UNIT_RULES[unit.type].foundsCity) return { ok: false, reason: 'CannotFoundCity' };
      if (unit.movesLeft <= 0) return { ok: false, reason: 'NoMovesLeft' };

      const siteCheck = canFoundCityAt(state, unit.tile);
      if (siteCheck !== 'ok') {
        return { ok: false, reason: siteCheck };
      }

      const events: GameEvent[] = [];
      const nextState = produce(state, (draft) => {
        const player = draft.players[playerId];
        if (!player) return;
        const cityId = draft.nextCityId++;
        const name = nextCityName(player.people, player.citiesFounded);
        player.citiesFounded += 1;

        draft.cities.push({
          id: cityId,
          owner: playerId,
          name,
          tile: unit.tile,
          founded: draft.turn,
        });

        draft.units = draft.units.filter((u) => u.id !== unit.id);

        for (const tIdx of tilesInRange(draft.map, unit.tile, 1)) {
          const tile = draft.map.tiles[tIdx];
          if (tile && tile.owner === null && tile.terrain !== 'ocean') {
            tile.owner = playerId;
          }
        }

        recomputePlayerVisibility(draft.map, draft.units, draft.cities, player);
        events.push({ type: 'CityFounded', player: playerId, cityId });
      });

      return { ok: true, state: nextState, events };
    }

    case 'SkipUnit': {
      const unit = state.units.find((u) => u.id === command.unitId);
      if (!unit) return { ok: false, reason: 'UnknownUnit' };
      if (unit.owner !== playerId) return { ok: false, reason: 'NotYourUnit' };
      if (unit.movesLeft <= 0) return { ok: false, reason: 'NoMovesLeft' };

      const nextState = produce(state, (draft) => {
        const draftUnit = draft.units.find((u) => u.id === command.unitId);
        if (!draftUnit) return;
        draftUnit.skipped = true;
        draftUnit.destination = null;
      });
      return {
        ok: true,
        state: nextState,
        events: [{ type: 'UnitSkipped', player: playerId, unitId: unit.id }],
      };
    }

    case 'EndTurn': {
      const allEvents: GameEvent[] = [];
      let working = state;

      for (let aiId = 1; aiId < working.players.length; aiId++) {
        working = produce(working, (draft) => {
          draft.currentPlayer = aiId;
          for (const u of draft.units) {
            if (u.owner === aiId && u.destination !== null) {
              advanceUnitAlongDestination(draft, u, allEvents);
            }
          }
        });
        working = playSimpleAiTurn(working, aiId, allEvents);
      }

      const nextState = produce(working, (draft) => {
        draft.turn += 1;
        draft.currentPlayer = 0;

        for (const u of draft.units) {
          u.movesLeft = UNIT_RULES[u.type].moves;
          u.skipped = false;
        }

        for (const p of draft.players) {
          recomputePlayerVisibility(draft.map, draft.units, draft.cities, p);
        }

        allEvents.push({ type: 'TurnStarted', turn: draft.turn });

        for (const u of draft.units) {
          if (u.owner === 0 && u.destination !== null) {
            advanceUnitAlongDestination(draft, u, allEvents);
          }
        }
      });

      return { ok: true, state: nextState, events: allEvents };
    }
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const doublure: EngineApi = {
  newGame(options: NewGameOptions): GameState {
    const opponents = Math.min(4, Math.max(1, Math.floor(options.opponents)));
    const playerCount = 1 + opponents;
    const rng0 = createRng(options.seed);
    const [map, rng1] = generateDemoMap(options.mapSize, options.landRatio ?? 0.3, rng0);
    const [starts, rng2] = pickStartingTiles(map, playerCount, rng1);
    const [shuffledPeoples, rngFinal] = shufflePeoples(rng2);

    const tileCount = map.width * map.height;
    const players: Player[] = [];
    const units: Unit[] = [];
    let nextUnitId = 1;

    const startingUnitTypes: readonly UnitType[] = ['settlers', 'scout', 'militia'];

    for (let id = 0; id < playerCount; id++) {
      const people = shuffledPeoples[id % shuffledPeoples.length] ?? PEOPLES[0]!;
      const startTile = starts[id] ?? 0;

      players.push({
        id,
        kind: id === 0 ? 'human' : 'ai',
        people: people.key,
        peopleName: people.name,
        visibility: new Array<Visibility>(tileCount).fill(Visibility.Unknown),
        citiesFounded: 0,
      });

      for (const type of startingUnitTypes) {
        units.push({
          id: nextUnitId++,
          type,
          owner: id,
          tile: startTile,
          movesLeft: UNIT_RULES[type].moves,
          destination: null,
          skipped: false,
        });
      }
    }

    const cities: City[] = [];
    for (const player of players) {
      recomputePlayerVisibility(map, units, cities, player);
    }

    return {
      version: STATE_VERSION,
      seed: options.seed,
      rng: rngFinal,
      turn: 1,
      currentPlayer: 0,
      map,
      players,
      units,
      cities,
      nextUnitId,
      nextCityId: 1,
    };
  },

  applyCommand(state: GameState, playerId: PlayerId, command: Command): CommandResult {
    return applyCommandInternal(state, playerId, command);
  },

  reachableTiles(state: GameState, unitId: UnitId): TileIndex[] {
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit || unit.movesLeft <= 0) return [];
    const player = state.players[unit.owner];
    if (!player) return [];

    const total = state.map.width * state.map.height;
    const bestRemaining = new Int32Array(total);
    bestRemaining.fill(-1);
    bestRemaining[unit.tile] = unit.movesLeft;

    const queue: TileIndex[] = [unit.tile];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const rem = bestRemaining[current] ?? -1;
      if (rem <= 0) continue;

      for (const next of neighbors(state.map, current)) {
        const vis = player.visibility[next] ?? Visibility.Unknown;
        if (vis === Visibility.Unknown) continue;
        const tile = state.map.tiles[next];
        if (!tile) continue;
        const cost = tileMoveCost(tile);
        if (cost === null) continue;
        if (isBlockedByVisibleForeigner(state, unit.owner, next)) continue;

        const nextRem = Math.max(0, rem - cost);
        if (nextRem > (bestRemaining[next] ?? -1)) {
          bestRemaining[next] = nextRem;
          if (nextRem > 0) {
            queue.push(next);
          }
        }
      }
    }

    const reachable: TileIndex[] = [];
    for (let i = 0; i < total; i++) {
      if (i !== unit.tile && (bestRemaining[i] ?? -1) >= 0) {
        reachable.push(i);
      }
    }
    return reachable;
  },

  findPath(state: GameState, unitId: UnitId, to: TileIndex): PathPlan | null {
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit) return null;
    const steps = computeShortestTiles(state, unit, to);
    if (!steps || steps.length === 0) return null;

    const maxMoves = UNIT_RULES[unit.type].moves;
    let turn = unit.movesLeft > 0 ? 1 : 2;
    let points = unit.movesLeft > 0 ? unit.movesLeft : maxMoves;
    const turnAt: number[] = [];

    for (const stepTile of steps) {
      if (points <= 0) {
        turn += 1;
        points = maxMoves;
      }
      const tile = state.map.tiles[stepTile];
      const cost = tile ? (tileMoveCost(tile) ?? maxMoves) : maxMoves;
      points = Math.max(0, points - cost);
      turnAt.push(turn);
    }

    const turns = turnAt[turnAt.length - 1] ?? 1;
    return { tiles: steps, turnAt, turns };
  },

  legalCommands(state: GameState, unitId: UnitId): Command[] {
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit || unit.owner !== state.currentPlayer || unit.movesLeft <= 0) {
      return [];
    }

    const commands: Command[] = [];
    if (UNIT_RULES[unit.type].foundsCity && canFoundCityAt(state, unit.tile) === 'ok') {
      commands.push({ type: 'FoundCity', unitId: unit.id });
    }
    if (!unit.skipped) {
      commands.push({ type: 'SkipUnit', unitId: unit.id });
    }
    return commands;
  },

  unitsAwaitingOrders(state: GameState, playerId: PlayerId): UnitId[] {
    return state.units
      .filter(
        (u) =>
          u.owner === playerId && u.movesLeft > 0 && !u.skipped && u.destination === null,
      )
      .sort((a, b) => a.id - b.id)
      .map((u) => u.id);
  },

  unitTypeInfo(type: UnitType): UnitTypeInfo {
    return UNIT_RULES[type];
  },

  serialize(state: GameState): string {
    return JSON.stringify(state);
  },

  deserialize(text: string): LoadResult {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, reason: 'Unreadable' };
    }

    if (!isPlainObject(parsed) || typeof parsed.version !== 'number') {
      return { ok: false, reason: 'Unreadable' };
    }

    if (parsed.version !== STATE_VERSION) {
      return {
        ok: false,
        reason: 'WrongVersion',
        found: parsed.version,
        expected: STATE_VERSION,
      };
    }

    if (
      typeof parsed.seed !== 'number' ||
      typeof parsed.rng !== 'number' ||
      typeof parsed.turn !== 'number' ||
      typeof parsed.currentPlayer !== 'number' ||
      !isPlainObject(parsed.map) ||
      typeof parsed.map.width !== 'number' ||
      typeof parsed.map.height !== 'number' ||
      !Array.isArray(parsed.map.tiles) ||
      !Array.isArray(parsed.players) ||
      !Array.isArray(parsed.units) ||
      !Array.isArray(parsed.cities)
    ) {
      return { ok: false, reason: 'Unreadable' };
    }

    return { ok: true, state: parsed as unknown as GameState };
  },
};
