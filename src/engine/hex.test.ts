import { describe, expect, it } from 'vitest';
import {
  DIRECTIONS,
  cubeToOffset,
  distance,
  isTileIndex,
  line,
  neighbor,
  neighbors,
  offsetToCube,
  opposite,
  ring,
  tilesInRange,
  toIndex,
  toOffset,
  wrapCol,
  type GridSize,
  type TileIndex,
} from './hex';

/** Every tile index of a grid. */
function allTiles(grid: GridSize): TileIndex[] {
  return Array.from({ length: grid.width * grid.height }, (_, i) => i);
}

/** True distances by breadth-first search over `neighbors`: the reference for `distance`. */
function bfsDistances(grid: GridSize, start: TileIndex): number[] {
  const result = new Array<number>(grid.width * grid.height).fill(-1);
  result[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head] as TileIndex;
    for (const next of neighbors(grid, current)) {
      if (result[next] === -1) {
        result[next] = (result[current] as number) + 1;
        queue.push(next);
      }
    }
  }
  return result;
}

function at(grid: GridSize, col: number, row: number): TileIndex {
  const index = toIndex(grid, col, row);
  if (index === null) throw new Error(`(${col}, ${row}) is off the map`);
  return index;
}

const GRIDS: GridSize[] = [
  { width: 8, height: 6 },
  { width: 7, height: 5 },
  { width: 5, height: 9 }, // taller than wide: the wrap still finds the shorter way
  { width: 3, height: 4 },
];

describe('hex: indices and coordinates', () => {
  const grid = { width: 7, height: 5 };

  it('index and offset coordinates convert both ways', () => {
    for (const index of allTiles(grid)) {
      const { col, row } = toOffset(grid, index);
      expect(toIndex(grid, col, row)).toBe(index);
    }
  });

  it('columns wrap east-west, rows do not', () => {
    expect(wrapCol(grid, -1)).toBe(6);
    expect(wrapCol(grid, 7)).toBe(0);
    expect(wrapCol(grid, -15)).toBe(6);
    expect(toIndex(grid, -1, 2)).toBe(toIndex(grid, 6, 2));
    expect(toIndex(grid, 0, -1)).toBeNull();
    expect(toIndex(grid, 0, 5)).toBeNull();
  });

  it('knows which numbers are tile indices', () => {
    expect(isTileIndex(grid, 0)).toBe(true);
    expect(isTileIndex(grid, 34)).toBe(true);
    expect(isTileIndex(grid, 35)).toBe(false);
    expect(isTileIndex(grid, -1)).toBe(false);
    expect(isTileIndex(grid, 1.5)).toBe(false);
    expect(isTileIndex(grid, Number.NaN)).toBe(false);
  });

  it('offset and cube coordinates convert both ways, with q + r + s = 0', () => {
    for (let row = -3; row < 8; row++) {
      for (let col = -9; col < 12; col++) {
        const cube = offsetToCube({ col, row });
        expect(cube.q + cube.r + cube.s).toBe(0);
        expect(cubeToOffset(cube)).toEqual({ col, row });
      }
    }
    expect(offsetToCube({ col: 0, row: 0 })).toEqual({ q: 0, r: 0, s: 0 });
  });
});

describe('hex: neighbours', () => {
  const grid = { width: 8, height: 6 };

  it('follow the odd-r layout: odd rows are shifted east', () => {
    // Even row: the tiles above and below are at the same column and the one to the west.
    expect(neighbors(grid, at(grid, 3, 2))).toEqual([
      at(grid, 4, 2), // east
      at(grid, 3, 1), // north-east
      at(grid, 2, 1), // north-west
      at(grid, 2, 2), // west
      at(grid, 2, 3), // south-west
      at(grid, 3, 3), // south-east
    ]);
    // Odd row: the same column and the one to the east.
    expect(neighbors(grid, at(grid, 3, 3))).toEqual([
      at(grid, 4, 3),
      at(grid, 4, 2),
      at(grid, 3, 2),
      at(grid, 2, 3),
      at(grid, 3, 4),
      at(grid, 4, 4),
    ]);
  });

  it('wrap around the planet', () => {
    expect(neighbor(grid, at(grid, 0, 2), 3)).toBe(at(grid, 7, 2));
    expect(neighbor(grid, at(grid, 7, 3), 0)).toBe(at(grid, 0, 3));
    expect(neighbor(grid, at(grid, 7, 3), 1)).toBe(at(grid, 0, 2));
    expect(neighbor(grid, at(grid, 0, 2), 4)).toBe(at(grid, 7, 3));
  });

  it('stop at the north and south edges', () => {
    expect(neighbor(grid, at(grid, 4, 0), 1)).toBeNull();
    expect(neighbor(grid, at(grid, 4, 0), 2)).toBeNull();
    expect(neighbor(grid, at(grid, 4, 5), 4)).toBeNull();
    expect(neighbor(grid, at(grid, 4, 5), 5)).toBeNull();
    expect(neighbors(grid, at(grid, 4, 0))).toHaveLength(4);
    expect(neighbors(grid, at(grid, 4, 5))).toHaveLength(4);
  });

  it('going one way then the opposite way comes back', () => {
    for (const index of allTiles(grid)) {
      for (const direction of DIRECTIONS) {
        const next = neighbor(grid, index, direction);
        if (next !== null) expect(neighbor(grid, next, opposite(direction))).toBe(index);
      }
    }
  });

  it('agree with the drawing formulas of the file header (centres, corners, edges)', () => {
    const size = 10;
    const centre = (col: number, row: number) => ({
      x: size * Math.sqrt(3) * (col + 0.5 * (row & 1)),
      y: size * 1.5 * row,
    });
    const corner = (c: { x: number; y: number }, i: number) => {
      const angle = (Math.PI / 180) * (60 * i - 30);
      return { x: c.x + size * Math.cos(angle), y: c.y + size * Math.sin(angle) };
    };
    // Tiles away from the seam and the poles, on an even row and an odd row.
    for (const [col, row] of [[3, 2], [3, 3]] as const) {
      const c = centre(col, row);
      for (const direction of DIRECTIONS) {
        const next = toOffset(grid, neighbor(grid, at(grid, col, row), direction) as TileIndex);
        const a = corner(c, (6 - direction) % 6);
        const b = corner(c, (7 - direction) % 6);
        // The neighbour's centre is the mirror of this centre across the shared edge.
        const expected = centre(next.col, next.row);
        expect(c.x + (a.x + b.x - 2 * c.x)).toBeCloseTo(expected.x, 9);
        expect(c.y + (a.y + b.y - 2 * c.y)).toBeCloseTo(expected.y, 9);
      }
    }
  });

  it('are six distinct tiles away from the edges, even on a 3-column map', () => {
    for (const g of GRIDS) {
      for (const index of allTiles(g)) {
        const { row } = toOffset(g, index);
        if (row === 0 || row === g.height - 1) continue;
        expect(new Set(neighbors(g, index)).size).toBe(6);
      }
    }
  });
});

describe('hex: distance', () => {
  it('matches a breadth-first search on every pair of tiles, wrap included', () => {
    for (const grid of GRIDS) {
      for (const a of allTiles(grid)) {
        const reference = bfsDistances(grid, a);
        for (const b of allTiles(grid)) {
          expect(distance(grid, a, b)).toBe(reference[b]);
        }
      }
    }
  });

  it('takes the shorter way around the planet', () => {
    const grid = { width: 10, height: 4 };
    expect(distance(grid, at(grid, 0, 1), at(grid, 9, 1))).toBe(1);
    expect(distance(grid, at(grid, 1, 1), at(grid, 6, 1))).toBe(5);
    expect(distance(grid, at(grid, 1, 1), at(grid, 7, 1))).toBe(4);
  });
});

describe('hex: rings and ranges', () => {
  it('a ring holds exactly the tiles at that distance', () => {
    for (const grid of GRIDS) {
      for (const center of allTiles(grid)) {
        for (let radius = 0; radius <= 6; radius++) {
          const expected = allTiles(grid).filter((t) => distance(grid, center, t) === radius);
          const actual = ring(grid, center, radius);
          expect(new Set(actual).size).toBe(actual.length);
          expect([...actual].sort((x, y) => x - y)).toEqual(expected);
        }
      }
    }
  });

  it('a ring away from the edges has 6 × radius tiles', () => {
    const grid = { width: 30, height: 20 };
    for (let radius = 1; radius <= 5; radius++) {
      expect(ring(grid, at(grid, 10, 10), radius)).toHaveLength(6 * radius);
    }
  });

  it('a range holds exactly the tiles within that distance', () => {
    for (const grid of GRIDS) {
      for (const center of allTiles(grid)) {
        for (let radius = 0; radius <= 6; radius++) {
          const expected = allTiles(grid).filter((t) => distance(grid, center, t) <= radius);
          const actual = tilesInRange(grid, center, radius);
          expect(new Set(actual).size).toBe(actual.length);
          expect([...actual].sort((x, y) => x - y)).toEqual(expected);
        }
      }
    }
  });

  it('a range away from the edges has 1 + 3r(r + 1) tiles', () => {
    const grid = { width: 30, height: 20 };
    for (let radius = 0; radius <= 5; radius++) {
      expect(tilesInRange(grid, at(grid, 15, 9), radius)).toHaveLength(1 + 3 * radius * (radius + 1));
    }
  });
});

describe('hex: lines', () => {
  it('go from one tile to the other through neighbours, distance + 1 tiles long', () => {
    for (const grid of GRIDS) {
      for (const a of allTiles(grid)) {
        for (const b of allTiles(grid)) {
          const path = line(grid, a, b);
          expect(path[0]).toBe(a);
          expect(path[path.length - 1]).toBe(b);
          expect(path).toHaveLength(distance(grid, a, b) + 1);
          for (let i = 1; i < path.length; i++) {
            expect(distance(grid, path[i - 1] as TileIndex, path[i] as TileIndex)).toBe(1);
          }
        }
      }
    }
  });

  it('cross the east-west seam when that way is shorter', () => {
    const grid = { width: 10, height: 4 };
    expect(line(grid, at(grid, 8, 1), at(grid, 1, 1))).toEqual([
      at(grid, 8, 1),
      at(grid, 9, 1),
      at(grid, 0, 1),
      at(grid, 1, 1),
    ]);
  });

  it('always give the same line for the same tiles', () => {
    const grid = { width: 12, height: 8 };
    expect(line(grid, at(grid, 1, 1), at(grid, 7, 6))).toEqual(line(grid, at(grid, 1, 1), at(grid, 7, 6)));
  });
});
