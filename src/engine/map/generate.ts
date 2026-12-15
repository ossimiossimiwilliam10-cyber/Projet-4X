import type { GameMap, MapSize, Relief, Terrain, Tile, TileIndex, Vegetation } from '../contract';
import { distance, neighbors, tilesInRange } from '../hex';

export interface GenerateMapOptions {
  readonly seed: number;
  readonly size: MapSize;
  readonly landRatio?: number;
}

const MAP_DIMENSIONS: Readonly<Record<MapSize, { width: number; height: number }>> = {
  small: { width: 60, height: 38 },
  standard: { width: 84, height: 54 },
  large: { width: 106, height: 66 },
};

/**
 * The shape of a generated world, tuned by playing. Shares are ranks among land tiles (0 to 1), so
 * each feature covers a predictable part of the land whatever the noise does. Coldness is 0 at the
 * equator and 1 at the poles, bent a little by noise so that climate bands are not straight lines.
 */
const WORLD = {
  /** Land thins out toward the poles: from this latitude, the land noise drops, by up to `polarLandPenalty`. */
  polarFrom: 0.55,
  polarLandPenalty: 0.3,
  /** How much a noise bends the climate bands. */
  bandJitter: 0.3,
  snowColderThan: 0.92,
  tundraColderThan: 0.8,
  /** Deserts lie in the dry belts on each side of the equator. */
  desertBelt: { from: 0.12, to: 0.45, drierThan: 0.35 },
  grasslandWetterThan: 0.5,
  /** Woods grow where their own noise is high, a little more readily on wet land. */
  forestAbove: 0.68,
  /** In the warm and wet lands, woods are jungle, and grow more readily. */
  jungle: { warmerThan: 0.22, wetterThan: 0.45, above: 0.5 },
  /** Marshes lie in the wettest lowlands. */
  marsh: { wetterThan: 0.92, lowerThan: 0.35 },
  /** Mountains along broken ridges (5 % of the land), hills around them (15 %). */
  mountainsAbove: 0.95,
  hillsAbove: 0.8,
  /** How much of the wetness comes from regional patches rather than broad regions. */
  wetnessDetail: 0.65,
  /** How much the wetness of the land favours woods. */
  woodsOnWetLand: 0.3,
  /**
   * Starts: each new one at least this share of the widest gap still open, then on the best land.
   * Never closer than `minimumSeparation` tiles.
   */
  startSpread: 0.75,
  minimumSeparation: 4,
} as const;

type Octaves = readonly (readonly [frequencyX: number, frequencyY: number, amplitude: number])[];

/** Broad shapes, a third of the map across: continents, climate regions. */
const BROAD: Octaves = [[3, 3, 0.48], [6, 5, 0.27], [12, 9, 0.16], [24, 17, 0.09]];
/** Ridge lines, long enough to make mountain ranges. */
const RANGES: Octaves = [[4, 4, 0.5], [8, 6, 0.3], [16, 11, 0.2]];
/** Patches measured in tiles, the same size on every map: woods, dry lands, passes. */
const PATCH_CELLS: readonly (readonly [cell: number, amplitude: number])[] = [[8, 0.45], [4, 0.35], [2, 0.2]];

function patchOctaves(width: number, height: number): Octaves {
  return PATCH_CELLS.map(([cell, amplitude]) =>
    [Math.max(2, Math.round(width / cell)), Math.max(2, Math.round(height / cell) + 1), amplitude] as const);
}

function smooth(value: number): number {
  return value * value * (3 - 2 * value);
}

function hash(seed: number, x: number, y: number): number {
  let value = (seed ^ Math.imul(x, 0x45d9f3b) ^ Math.imul(y, 0x119de1f3)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = (value ^ (value >>> 16)) >>> 0;
  return value / 4294967296;
}

function valueNoise(seed: number, col: number, row: number, width: number, height: number, frequencyX: number, frequencyY: number): number {
  const x = (col / width) * frequencyX;
  const y = (row / (height - 1)) * (frequencyY - 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smooth(x - x0);
  const ty = smooth(y - y0);
  const x1 = (x0 + 1) % frequencyX;
  const y1 = Math.min(frequencyY - 1, y0 + 1);
  const a = hash(seed, x0, y0) * (1 - tx) + hash(seed, x1, y0) * tx;
  const b = hash(seed, x0, y1) * (1 - tx) + hash(seed, x1, y1) * tx;
  return a * (1 - ty) + b * ty;
}

function octaveNoise(seed: number, col: number, row: number, width: number, height: number, octaves: Octaves): number {
  let total = 0;
  let weight = 0;
  for (const [frequencyX, frequencyY, amplitude] of octaves) {
    total += valueNoise(seed, col, row, width, height, frequencyX, frequencyY) * amplitude;
    weight += amplitude;
  }
  return total / weight;
}

/** 0 on the equator, 1 on the north and south edges. */
function latitude(row: number, height: number): number {
  return Math.abs((row / (height - 1)) * 2 - 1);
}

/** For each value, its rank among all of them as a share in [0, 1): any noise becomes an even spread. */
function shares(values: readonly number[]): number[] {
  const order = values.map((value, index) => ({ value, index }));
  order.sort((a, b) => a.value - b.value || a.index - b.index);
  const result = new Array<number>(values.length).fill(0);
  order.forEach(({ index }, rank) => {
    result[index] = rank / values.length;
  });
  return result;
}

function classifyLand(coldness: number, wetness: number, woods: number, ridge: number): Tile {
  let relief: Relief = 'flat';
  if (ridge > WORLD.mountainsAbove) relief = 'mountains';
  else if (ridge > WORLD.hillsAbove) relief = 'hills';

  let terrain: Terrain;
  const { desertBelt } = WORLD;
  if (coldness > WORLD.snowColderThan) terrain = 'snow';
  else if (coldness > WORLD.tundraColderThan) terrain = 'tundra';
  else if (coldness > desertBelt.from && coldness < desertBelt.to && wetness < desertBelt.drierThan) terrain = 'desert';
  else if (wetness > WORLD.grasslandWetterThan) terrain = 'grassland';
  else terrain = 'plains';

  let vegetation: Vegetation = 'none';
  if (relief !== 'mountains' && terrain !== 'snow' && terrain !== 'desert') {
    const { jungle, marsh } = WORLD;
    if (relief === 'flat' && terrain === 'grassland' && wetness > marsh.wetterThan && ridge < marsh.lowerThan) {
      vegetation = 'marsh';
    } else if (terrain !== 'tundra' && coldness < jungle.warmerThan && wetness > jungle.wetterThan && woods > jungle.above) {
      vegetation = 'jungle';
    } else if (woods > WORLD.forestAbove) {
      vegetation = 'forest';
    }
  }
  return { terrain, relief, vegetation, owner: null, improvement: null };
}

export function generateMap({ seed, size, landRatio = 0.3 }: GenerateMapOptions): GameMap {
  if (!Number.isFinite(landRatio) || landRatio <= 0 || landRatio >= 1) {
    throw new RangeError('landRatio must be greater than 0 and less than 1');
  }
  const { width, height } = MAP_DIMENSIONS[size];
  const grid = { width, height };
  const total = width * height;
  const landCount = Math.max(1, Math.min(total - 1, Math.round(total * landRatio)));
  const patches = patchOctaves(width, height);
  const noise = (salt: number, index: number, octaves: Octaves = BROAD) =>
    octaveNoise(seed ^ salt, index % width, Math.floor(index / width), width, height, octaves);

  // Land: the highest points of a noise that wraps east-west, a little lower near the poles.
  const landScores = Array.from({ length: total }, (_, index) => {
    const polar = Math.max(0, (latitude(Math.floor(index / width), height) - WORLD.polarFrom) / (1 - WORLD.polarFrom));
    return { index, score: noise(0, index) - WORLD.polarLandPenalty * polar };
  });
  landScores.sort((a, b) => b.score - a.score || a.index - b.index);
  const land = new Set(landScores.slice(0, landCount).map(({ index }) => index));
  const landTiles = [...land].sort((a, b) => a - b);

  // How wet the land is: broad wet and dry regions, broken into patches. Where its ridges run: a
  // ridge follows the middle line of a noise, and a regional noise lowers it in places, so that
  // mountain ranges have passes.
  const rawWetness = landTiles.map((index) =>
    (1 - WORLD.wetnessDetail) * noise(0x2c1b3c6d, index) + WORLD.wetnessDetail * noise(0x1f83d9ab, index, patches));
  const wetness = shares(rawWetness);
  const woods = shares(landTiles.map((index, position) =>
    (1 - WORLD.woodsOnWetLand) * noise(0x9b05688c, index, patches) + WORLD.woodsOnWetLand * (rawWetness[position] as number)));
  const ridges = shares(landTiles.map((index) => {
    const crest = 1 - Math.abs(2 * noise(0x51ed270b, index, RANGES) - 1);
    return crest * (0.6 + 0.4 * noise(0x3c6ef372, index, patches));
  }));

  const tiles: Tile[] = Array.from({ length: total }, (_, index) => {
    const coastal = !land.has(index) && neighbors(grid, index).some((next) => land.has(next));
    return { terrain: coastal ? 'coast' : 'ocean', relief: 'flat', vegetation: 'none', owner: null, improvement: null };
  });
  landTiles.forEach((index, position) => {
    const jitter = (0.75 * noise(0x6a09e667, index) + 0.25 * noise(0x5be0cd19, index, patches) - 0.5) * WORLD.bandJitter;
    const coldness = latitude(Math.floor(index / width), height) + jitter;
    tiles[index] = classifyLand(coldness, wetness[position] as number, woods[position] as number, ridges[position] as number);
  });

  return { width, height, tiles };
}

function isPassableLand(tile: Tile): boolean {
  return tile.terrain !== 'ocean' && tile.terrain !== 'coast' && tile.relief !== 'mountains';
}

/** Land a people can live on from the start: grassland or plains, flat or hilly, at most wooded. */
function isFertile(tile: Tile): boolean {
  return (tile.terrain === 'grassland' || tile.terrain === 'plains')
    && tile.relief !== 'mountains'
    && (tile.vegetation === 'none' || tile.vegetation === 'forest');
}

function isOpenFertile(tile: Tile): boolean {
  return isFertile(tile) && tile.vegetation === 'none';
}

/**
 * Starting positions. The first goes to the best land (the most fertile tiles within two steps),
 * picked by the seed among equals. Each next one keeps away from those already chosen (at least
 * `startSpread` of the widest gap still open), then takes the best land there. Open fertile land
 * first; if a strange map has too little of it, any passable land.
 */
export function chooseStartingPositions(map: GameMap, count: number, seed = 0): TileIndex[] {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('count must be a positive integer');
  const grid = { width: map.width, height: map.height };
  const candidates = (startOn: (tile: Tile) => boolean, around: (tile: Tile) => boolean, minimumRoom: number) =>
    map.tiles.flatMap((tile, index) => {
      if (!startOn(tile)) return [];
      const room = tilesInRange(grid, index, 2).filter((near) => around(map.tiles[near] as Tile)).length;
      return room >= minimumRoom ? [{ index, room, tieBreak: hash(seed ^ 0x2545f491, index, 7) }] : [];
    });
  let pool = candidates(isOpenFertile, isFertile, 12);
  if (pool.length < count) pool = candidates(isPassableLand, isPassableLand, 12);
  if (pool.length < count) pool = candidates(isPassableLand, isPassableLand, 1);
  if (pool.length < count) throw new Error(`Not enough passable land for ${count} players`);

  const chosen: TileIndex[] = [];
  while (chosen.length < count) {
    const open = pool
      .filter(({ index }) => !chosen.includes(index))
      .map((candidate) => ({
        ...candidate,
        separation: chosen.length === 0
          ? Number.POSITIVE_INFINITY
          : Math.min(...chosen.map((start) => distance(grid, start, candidate.index))),
      }));
    const widest = open.reduce((best, { separation }) => Math.max(best, separation), 0);
    const floor = chosen.length === 0 ? 0 : Math.max(WORLD.minimumSeparation, Math.floor(widest * WORLD.startSpread));
    const eligible = open.filter(({ separation }) => separation >= floor);
    eligible.sort((a, b) => b.room - a.room || a.tieBreak - b.tieBreak || a.index - b.index);
    const next = eligible[0];
    if (next === undefined) throw new Error('Could not place all starting positions');
    chosen.push(next.index);
  }
  return chosen;
}
