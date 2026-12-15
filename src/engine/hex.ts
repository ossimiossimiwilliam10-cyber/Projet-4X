/**
 * The hexagonal grid, shared by the whole game: the engine's rules, the map drawing, the interface.
 *
 * Conventions, fixed for the whole project:
 * - Pointy-top hexagons in "odd-r" offset layout: a tile is { col, row }, and odd rows are shifted
 *   half a hexagon to the east. Row 0 is the north edge.
 * - The map wraps east-west like a planet: a column is taken modulo the width. North and south do
 *   not wrap.
 * - A tile lives at index `row * width + col` (`TileIndex`).
 * - Directions, in this order: 0 east, 1 north-east, 2 north-west, 3 west, 4 south-west,
 *   5 south-east.
 *
 * Drawing (for src/render): with `size` the distance from a hexagon's centre to a corner, the
 * centre of (col, row) is at x = size * sqrt(3) * (col + 0.5 * (row & 1)), y = size * 1.5 * row.
 * Corner i (0 to 5) is at the angle 60° * i - 30°, in screen coordinates (y pointing down), so
 * corner 0 is the upper-right one and the corners go clockwise on screen. The edge shared with the
 * neighbour in direction d joins corners (6 - d) % 6 and (7 - d) % 6.
 *
 * Calculations go through cube coordinates (q + r + s = 0). Every function is pure.
 */

/** Index of a tile in a map's tile array: `row * width + col`. */
export type TileIndex = number;

/** The size of a grid. A `GameMap` has this shape. */
export interface GridSize {
  readonly width: number;
  readonly height: number;
}

/** Offset coordinates ("odd-r"). A tile of the map has 0 <= col < width and 0 <= row < height. */
export interface OffsetCoord {
  col: number;
  row: number;
}

/** Cube coordinates, with q + r + s = 0. */
export interface CubeCoord {
  q: number;
  r: number;
  s: number;
}

/** 0 east, 1 north-east, 2 north-west, 3 west, 4 south-west, 5 south-east. */
export type Direction = 0 | 1 | 2 | 3 | 4 | 5;

/** The six directions, in order. */
export const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3, 4, 5];

const CUBE_DIRECTIONS = [
  { q: 1, r: 0, s: -1 }, // east
  { q: 1, r: -1, s: 0 }, // north-east
  { q: 0, r: -1, s: 1 }, // north-west
  { q: -1, r: 0, s: 1 }, // west
  { q: -1, r: 1, s: 0 }, // south-west
  { q: 0, r: 1, s: -1 }, // south-east
] as const satisfies readonly CubeCoord[];

/** The direction pointing the other way. */
export function opposite(direction: Direction): Direction {
  return ((direction + 3) % 6) as Direction;
}

/** Brings any column back into [0, width): the map wraps east-west. */
export function wrapCol(grid: GridSize, col: number): number {
  return ((col % grid.width) + grid.width) % grid.width;
}

/** True if `index` is the index of a tile of this grid. */
export function isTileIndex(grid: GridSize, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < grid.width * grid.height;
}

/** The index of (col, row), the column wrapped; null if the row is off the map (north or south). */
export function toIndex(grid: GridSize, col: number, row: number): TileIndex | null {
  if (row < 0 || row >= grid.height) return null;
  return row * grid.width + wrapCol(grid, col);
}

/** The offset coordinates of a tile index. */
export function toOffset(grid: GridSize, index: TileIndex): OffsetCoord {
  return { col: index % grid.width, row: Math.floor(index / grid.width) };
}

/** Offset to cube coordinates. Works for unwrapped columns too (outside [0, width)). */
export function offsetToCube({ col, row }: OffsetCoord): CubeCoord {
  const q = col - (row - (row & 1)) / 2;
  // `0 - q - row` rather than `-q - row`: no negative zero in the result.
  return { q, r: row, s: 0 - q - row };
}

/** Cube to offset coordinates. The column is not wrapped. */
export function cubeToOffset({ q, r }: CubeCoord): OffsetCoord {
  return { col: q + (r - (r & 1)) / 2, row: r };
}

/** Distance between two cube positions, without wrapping. */
export function cubeDistance(a: CubeCoord, b: CubeCoord): number {
  return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s));
}

/** The neighbour of a tile in one direction; null past the north or south edge. */
export function neighbor(grid: GridSize, index: TileIndex, direction: Direction): TileIndex | null {
  const cube = offsetToCube(toOffset(grid, index));
  const step = CUBE_DIRECTIONS[direction];
  const { col, row } = cubeToOffset({ q: cube.q + step.q, r: cube.r + step.r, s: cube.s + step.s });
  return toIndex(grid, col, row);
}

/** The neighbours of a tile, in direction order: six, or four on the north and south edges. */
export function neighbors(grid: GridSize, index: TileIndex): TileIndex[] {
  const result: TileIndex[] = [];
  for (const direction of DIRECTIONS) {
    const next = neighbor(grid, index, direction);
    if (next !== null) result.push(next);
  }
  return result;
}

/** The unwrapped position of `b` seen from `a`, the shorter way around the planet. */
function nearestCube(grid: GridSize, a: OffsetCoord, b: OffsetCoord): CubeCoord {
  // Taking b at column a.col + dcol or a.col + dcol - width is enough: every other copy is farther.
  const dcol = wrapCol(grid, b.col - a.col);
  const from = offsetToCube(a);
  const east = offsetToCube({ col: a.col + dcol, row: b.row });
  const west = offsetToCube({ col: a.col + dcol - grid.width, row: b.row });
  return cubeDistance(from, east) <= cubeDistance(from, west) ? east : west;
}

/** Number of steps between two tiles, the shorter way around the planet. */
export function distance(grid: GridSize, a: TileIndex, b: TileIndex): number {
  const from = toOffset(grid, a);
  return cubeDistance(offsetToCube(from), nearestCube(grid, from, toOffset(grid, b)));
}

/** The tiles at exactly `radius` steps from `center` (radius 0: the centre alone). */
export function ring(grid: GridSize, center: TileIndex, radius: number): TileIndex[] {
  if (radius === 0) return [center];
  const origin = offsetToCube(toOffset(grid, center));
  const start = CUBE_DIRECTIONS[4];
  let cube: CubeCoord = {
    q: origin.q + start.q * radius,
    r: origin.r + start.r * radius,
    s: origin.s + start.s * radius,
  };
  const seen = new Set<TileIndex>();
  const result: TileIndex[] = [];
  for (const direction of DIRECTIONS) {
    const step = CUBE_DIRECTIONS[direction];
    for (let i = 0; i < radius; i++) {
      const { col, row } = cubeToOffset(cube);
      const index = toIndex(grid, col, row);
      // On a narrow map, a large ring meets itself around the planet: keep each tile once, and
      // only if it really is `radius` steps away.
      if (index !== null && !seen.has(index) && distance(grid, center, index) === radius) {
        seen.add(index);
        result.push(index);
      }
      cube = { q: cube.q + step.q, r: cube.r + step.r, s: cube.s + step.s };
    }
  }
  return result;
}

/** The tiles at most `radius` steps from `center`, the centre included. */
export function tilesInRange(grid: GridSize, center: TileIndex, radius: number): TileIndex[] {
  const origin = offsetToCube(toOffset(grid, center));
  const seen = new Set<TileIndex>();
  const result: TileIndex[] = [];
  for (let dq = -radius; dq <= radius; dq++) {
    for (let dr = Math.max(-radius, -dq - radius); dr <= Math.min(radius, -dq + radius); dr++) {
      const { col, row } = cubeToOffset({ q: origin.q + dq, r: origin.r + dr, s: origin.s - dq - dr });
      const index = toIndex(grid, col, row);
      if (index !== null && !seen.has(index)) {
        seen.add(index);
        result.push(index);
      }
    }
  }
  return result;
}

function cubeRound(q: number, r: number, s: number): CubeCoord {
  let rq = Math.round(q);
  let rr = Math.round(r);
  let rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = 0 - rr - rs;
  else if (dr > ds) rr = 0 - rq - rs;
  else rs = 0 - rq - rr;
  return { q: rq, r: rr, s: rs };
}

/**
 * The straight line of tiles from `a` to `b`, both included, the shorter way around the planet:
 * distance(a, b) + 1 tiles, each next to the one before. Useful for lines of sight.
 */
export function line(grid: GridSize, a: TileIndex, b: TileIndex): TileIndex[] {
  const fromOffset = toOffset(grid, a);
  const from = offsetToCube(fromOffset);
  const to = nearestCube(grid, fromOffset, toOffset(grid, b));
  const steps = cubeDistance(from, to);
  if (steps === 0) return [a];
  // A tiny nudge so that a line running exactly between two tiles always picks the same side.
  const nudge = { q: 1e-6, r: 2e-6, s: -3e-6 };
  const result: TileIndex[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cube = cubeRound(
      from.q + nudge.q + (to.q - from.q) * t,
      from.r + nudge.r + (to.r - from.r) * t,
      from.s + nudge.s + (to.s - from.s) * t,
    );
    const { col, row } = cubeToOffset(cube);
    const index = toIndex(grid, col, row);
    if (index !== null) result.push(index);
  }
  return result;
}
