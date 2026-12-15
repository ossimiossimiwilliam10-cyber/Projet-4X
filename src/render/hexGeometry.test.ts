import { describe, expect, it } from 'vitest';
import { toIndex } from '../engine/hex';
import {
  computeTilesCentroid,
  HEX_WIDTH,
  mapWorldSpan,
  pixelToTile,
  tileCenter,
  unwrapPathNodes,
} from './hexGeometry';

describe('hexGeometry', () => {
  const grid = { width: 20, height: 12 };

  it('converts tile centres back to the exact TileIndex across wrapped columns', () => {
    for (let row = 0; row < grid.height; row++) {
      for (let col = 0; col < grid.width; col++) {
        const expected = toIndex(grid, col, row);
        const center = tileCenter(col, row);
        expect(pixelToTile(grid, center.x, center.y)).toBe(expected);
        expect(pixelToTile(grid, center.x - grid.width * HEX_WIDTH, center.y)).toBe(expected);
        expect(pixelToTile(grid, center.x + grid.width * HEX_WIDTH, center.y)).toBe(expected);
      }
    }
    expect(pixelToTile(grid, 0, -200)).toBeNull();
  });

  it('unwraps a path crossing the east-west seam without jumping across the map', () => {
    const start = toIndex(grid, 19, 4)!;
    const step1 = toIndex(grid, 0, 4)!;
    const step2 = toIndex(grid, 1, 4)!;

    const nodes = unwrapPathNodes(grid, start, [step1, step2]);
    expect(nodes).toHaveLength(3);
    expect(Math.abs(nodes[1]!.x - nodes[0]!.x)).toBeCloseTo(HEX_WIDTH, 5);
    expect(Math.abs(nodes[2]!.x - nodes[1]!.x)).toBeCloseTo(HEX_WIDTH, 5);
  });

  it('computes a seam-aware centroid for units straddling column 0', () => {
    const left = toIndex(grid, 19, 2)!;
    const right = toIndex(grid, 0, 2)!;
    const centroid = computeTilesCentroid(grid, [left, right]);
    const span = mapWorldSpan(grid);
    // The midpoint between col 19 and col 20 (= wrapped 0) lies near the seam, not at width / 2.
    const distToSeam = Math.min(centroid.x, span.wrapWidth - centroid.x);
    expect(distToSeam).toBeLessThan(HEX_WIDTH);
  });
});
