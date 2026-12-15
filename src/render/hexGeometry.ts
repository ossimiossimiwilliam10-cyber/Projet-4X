import {
  cubeToOffset,
  toIndex,
  toOffset,
  wrapCol,
  type Direction,
  type GridSize,
  type TileIndex,
} from '../engine/hex';

export const HEX_SIZE = 28;
const SQRT3 = Math.sqrt(3);
export const HEX_WIDTH = HEX_SIZE * SQRT3;
export const HEX_ROW_STEP = HEX_SIZE * 1.5;

export interface Point2D {
  x: number;
  y: number;
}

function buildCornerOffsets(radius: number): readonly Point2D[] {
  const corners: Point2D[] = [];
  for (let i = 0; i < 6; i++) {
    const angleRad = ((60 * i - 30) * Math.PI) / 180;
    corners.push({
      x: radius * Math.cos(angleRad),
      y: radius * Math.sin(angleRad),
    });
  }
  return corners;
}

export const UNIT_HEX_CORNERS: readonly Point2D[] = buildCornerOffsets(1);

export function hexPolygonPoints(cx: number, cy: number, radius = HEX_SIZE): number[] {
  const pts = new Array<number>(12);
  for (let i = 0; i < 6; i++) {
    const c = UNIT_HEX_CORNERS[i]!;
    pts[i * 2] = cx + c.x * radius;
    pts[i * 2 + 1] = cy + c.y * radius;
  }
  return pts;
}

/**
 * Endpoints of the hexagon edge facing `direction`, matching src/engine/hex.ts:
 * corner (6 - d) % 6 to corner (7 - d) % 6.
 */
export function hexEdgeEndpoints(
  cx: number,
  cy: number,
  direction: Direction,
  radius = HEX_SIZE,
): [Point2D, Point2D] {
  const c0 = UNIT_HEX_CORNERS[(6 - direction) % 6]!;
  const c1 = UNIT_HEX_CORNERS[(7 - direction) % 6]!;
  return [
    { x: cx + c0.x * radius, y: cy + c0.y * radius },
    { x: cx + c1.x * radius, y: cy + c1.y * radius },
  ];
}

export function tileCenter(col: number, row: number, size = HEX_SIZE): Point2D {
  return {
    x: size * SQRT3 * (col + 0.5 * (row & 1)),
    y: size * 1.5 * row,
  };
}

export function tileIndexCenter(grid: GridSize, index: TileIndex, size = HEX_SIZE): Point2D {
  const { col, row } = toOffset(grid, index);
  return tileCenter(col, row, size);
}

export function mapWorldSpan(
  grid: GridSize,
  size = HEX_SIZE,
): { wrapWidth: number; minY: number; maxY: number; totalHeight: number } {
  const wrapWidth = grid.width * size * SQRT3;
  const minY = -size;
  const maxY = Math.max(0, grid.height - 1) * size * 1.5 + size;
  return {
    wrapWidth,
    minY,
    maxY,
    totalHeight: maxY - minY,
  };
}

export function wrapWorldX(x: number, wrapWidth: number): number {
  if (wrapWidth <= 0) return x;
  return ((x % wrapWidth) + wrapWidth) % wrapWidth;
}

function cubeRound(qf: number, rf: number, sf: number): { q: number; r: number; s: number } {
  let rq = Math.round(qf);
  let rr = Math.round(rf);
  let rs = Math.round(sf);
  const dq = Math.abs(rq - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(rs - sf);
  if (dq > dr && dq > ds) {
    rq = 0 - rr - rs;
  } else if (dr > ds) {
    rr = 0 - rq - rs;
  } else {
    rs = 0 - rq - rr;
  }
  return { q: rq, r: rr, s: rs };
}

/**
 * Converts world coordinates (with any east-west wrapped X) to a map TileIndex,
 * or null if north/south of the map.
 */
export function pixelToTile(
  grid: GridSize,
  worldX: number,
  worldY: number,
  size = HEX_SIZE,
): TileIndex | null {
  const rf = worldY / (1.5 * size);
  const qf = worldX / (SQRT3 * size) - 0.5 * rf;
  const sf = 0 - qf - rf;
  const rounded = cubeRound(qf, rf, sf);
  const { col, row } = cubeToOffset(rounded);
  return toIndex(grid, col, row);
}

function shortestColDelta(fromCol: number, toWrappedCol: number, width: number): number {
  const currentWrapped = wrapCol({ width, height: 1 }, fromCol);
  let delta = toWrappedCol - currentWrapped;
  if (delta > width / 2) delta -= width;
  else if (delta < -width / 2) delta += width;
  return delta;
}

export interface UnwrappedPathNode {
  tile: TileIndex;
  x: number;
  y: number;
}

/**
 * Unwraps a sequence of path tiles starting at `startTile` so a polyline crossing
 * the east-west seam stays continuous instead of jumping across the world.
 */
export function unwrapPathNodes(
  grid: GridSize,
  startTile: TileIndex,
  tiles: readonly TileIndex[],
  size = HEX_SIZE,
): UnwrappedPathNode[] {
  const startOffset = toOffset(grid, startTile);
  let unwrappedCol = startOffset.col;
  const startPos = tileCenter(unwrappedCol, startOffset.row, size);
  const nodes: UnwrappedPathNode[] = [{ tile: startTile, x: startPos.x, y: startPos.y }];

  for (const tile of tiles) {
    const nextOffset = toOffset(grid, tile);
    unwrappedCol += shortestColDelta(unwrappedCol, nextOffset.col, grid.width);
    const pos = tileCenter(unwrappedCol, nextOffset.row, size);
    nodes.push({ tile, x: pos.x, y: pos.y });
  }
  return nodes;
}

/**
 * Computes the world-space centroid of a set of tiles, unwrapping columns relative
 * to the first tile so groups straddling the east-west seam stay together.
 */
export function computeTilesCentroid(
  grid: GridSize,
  tiles: readonly TileIndex[],
  size = HEX_SIZE,
): Point2D {
  const span = mapWorldSpan(grid, size);
  if (tiles.length === 0) {
    return { x: span.wrapWidth * 0.5, y: (span.minY + span.maxY) * 0.5 };
  }

  const anchor = toOffset(grid, tiles[0]!);
  let sumX = 0;
  let sumY = 0;
  for (const t of tiles) {
    const off = toOffset(grid, t);
    const col = anchor.col + shortestColDelta(anchor.col, off.col, grid.width);
    const pos = tileCenter(col, off.row, size);
    sumX += pos.x;
    sumY += pos.y;
  }

  return {
    x: wrapWorldX(sumX / tiles.length, span.wrapWidth),
    y: sumY / tiles.length,
  };
}
