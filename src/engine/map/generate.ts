import type { GameMap, MapSize, Tile, TileIndex } from '../contract';
import { distance, neighbors, tilesInRange, toOffset } from '../hex';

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

function octaveNoise(seed: number, col: number, row: number, width: number, height: number): number {
  let total = 0;
  let weight = 0;
  for (const [frequencyX, frequencyY, amplitude] of [[3, 3, 0.48], [6, 5, 0.27], [12, 9, 0.16], [24, 17, 0.09]] as const) {
    total += valueNoise(seed, col, row, width, height, frequencyX, frequencyY) * amplitude;
    weight += amplitude;
  }
  return total / weight;
}

function climateTerrain(row: number, height: number, climate: number): Tile['terrain'] {
  const latitude = Math.abs((row / (height - 1)) * 2 - 1);
  if (latitude > 0.84) return 'snow';
  if (latitude > 0.68) return 'tundra';
  if (latitude < 0.28 && climate > 0.35) return 'desert';
  return climate > 0.58 ? 'plains' : 'grassland';
}

export function generateMap({ seed, size, landRatio = 0.3 }: GenerateMapOptions): GameMap {
  if (!Number.isFinite(landRatio) || landRatio <= 0 || landRatio >= 1) {
    throw new RangeError('landRatio must be greater than 0 and less than 1');
  }
  const { width, height } = MAP_DIMENSIONS[size];
  const total = width * height;
  const landCount = Math.max(1, Math.min(total - 1, Math.round(total * landRatio)));
  const landScores = Array.from({ length: total }, (_, index) => {
    const col = index % width;
    const row = Math.floor(index / width);
    return { index, score: octaveNoise(seed, col, row, width, height) };
  });
  landScores.sort((a, b) => b.score - a.score || a.index - b.index);
  const land = new Set(landScores.slice(0, landCount).map(({ index }) => index));
  const reliefNoise = Array.from({ length: total }, (_, index) => {
    const col = index % width;
    const row = Math.floor(index / width);
    return octaveNoise(seed ^ 0x51ed270b, col, row, width, height);
  });
  const vegetationNoise = Array.from({ length: total }, (_, index) => {
    const col = index % width;
    const row = Math.floor(index / width);
    return octaveNoise(seed ^ 0x2c1b3c6d, col, row, width, height);
  });

  const map: GameMap = {
    width,
    height,
    tiles: Array.from({ length: total }, (_, index) => {
      const { row } = toOffset({ width, height }, index);
      if (!land.has(index)) {
        const coastal = neighbors({ width, height }, index).some((neighbor) => land.has(neighbor));
        return { terrain: coastal ? 'coast' : 'ocean', relief: 'flat', vegetation: 'none', owner: null };
      }

      const climate = reliefNoise[index] as number;
      const terrain = climateTerrain(row, height, climate);
      const reliefValue = vegetationNoise[index] as number;
      const relief = reliefValue > 0.89 ? 'mountains' : reliefValue > 0.65 ? 'hills' : 'flat';
      const vegetationValue = ((reliefNoise[index] as number) + (vegetationNoise[index] as number)) / 2;
      const vegetation = terrain === 'desert' || terrain === 'snow' || terrain === 'tundra'
        ? 'none'
        : terrain === 'grassland' && vegetationValue > 0.79
          ? 'jungle'
          : vegetationValue > 0.7
            ? 'forest'
            : vegetationValue < 0.16
              ? 'marsh'
              : 'none';
      return { terrain, relief, vegetation, owner: null };
    }),
  };

  return map;
}

function isPassableLand(tile: Tile): boolean {
  return tile.terrain !== 'ocean' && tile.terrain !== 'coast' && tile.relief !== 'mountains';
}

export function chooseStartingPositions(map: GameMap, count: number): TileIndex[] {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('count must be a positive integer');
  const grid = { width: map.width, height: map.height };
  const candidates = map.tiles.flatMap((tile, index) => {
    if (!isPassableLand(tile)) return [];
    const localLand = tilesInRange(grid, index, 2).filter((neighbor) => isPassableLand(map.tiles[neighbor] as Tile)).length;
    return localLand >= 12 ? [{ index, localLand }] : [];
  });
  const pool = candidates.length > 0
    ? candidates
    : map.tiles.flatMap((tile, index) => isPassableLand(tile) ? [{ index, localLand: 0 }] : []);
  if (pool.length < count) throw new Error(`Not enough passable land for ${count} players`);

  const chosen: TileIndex[] = [];
  while (chosen.length < count) {
    const remaining = pool.filter(({ index }) => !chosen.includes(index));
    const ranked = remaining.map((candidate) => ({
      ...candidate,
      separation: chosen.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...chosen.map((start) => distance(grid, start, candidate.index))),
    }));
    ranked.sort((a, b) => b.separation - a.separation || b.localLand - a.localLand || a.index - b.index);
    const next = ranked.find((candidate) => candidate.separation >= 8)
      ?? ranked.find((candidate) => candidate.separation > 3);
    if (next === undefined) throw new Error('Could not place all starting positions');
    chosen.push(next.index);
  }
  return chosen;
}
