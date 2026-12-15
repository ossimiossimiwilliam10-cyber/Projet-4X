import { describe, expect, it } from 'vitest';
import type { Tile } from '../contract';
import { distance, tilesInRange } from '../hex';
import { chooseStartingPositions, generateMap } from './generate';

describe('generateMap', () => {
  it('is deterministic and uses the requested dimensions', () => {
    const first = generateMap({ seed: 451, size: 'standard' });
    expect(generateMap({ seed: 451, size: 'standard' })).toEqual(first);
    expect(first).toMatchObject({ width: 84, height: 54 });
    expect(first.tiles).toHaveLength(84 * 54);
    expect(generateMap({ seed: 451, size: 'small' })).toMatchObject({ width: 60, height: 38 });
    expect(generateMap({ seed: 451, size: 'large' })).toMatchObject({ width: 106, height: 66 });
  });

  it('keeps the solid land share close to the requested ratio', () => {
    const map = generateMap({ seed: 98_331, size: 'small', landRatio: 0.3 });
    const solidLand = map.tiles.filter((tile) => tile.terrain !== 'ocean' && tile.terrain !== 'coast').length;
    expect(solidLand / map.tiles.length).toBeGreaterThanOrEqual(0.295);
    expect(solidLand / map.tiles.length).toBeLessThanOrEqual(0.305);
    expect(() => generateMap({ seed: 1, size: 'small', landRatio: 1 })).toThrow(RangeError);
  });

  it('wraps the noise across the east-west seam', () => {
    const map = generateMap({ seed: 173, size: 'small' });
    const same = (left: number, right: number) => {
      let matches = 0;
      for (let row = 0; row < map.height; row++) {
        const a = map.tiles[row * map.width + left];
        const b = map.tiles[row * map.width + right];
        if (a !== undefined && b !== undefined && a.terrain === b.terrain && a.relief === b.relief && a.vegetation === b.vegetation) matches++;
      }
      return matches / map.height;
    };
    const seam = same(map.width - 1, 0);
    const adjacent = same(0, 1);
    expect(Math.abs(seam - adjacent)).toBeLessThan(0.2);
  });

  it('gives every kind of land its place, in credible shares', () => {
    const seen = new Set<string>();
    for (const seed of [3, 77, 2026]) {
      const map = generateMap({ seed, size: 'standard' });
      const land = map.tiles.filter((tile) => tile.terrain !== 'ocean' && tile.terrain !== 'coast');
      const share = (test: (tile: Tile) => boolean) => land.filter(test).length / land.length;
      for (const tile of land) seen.add(tile.terrain).add(tile.vegetation);
      for (const vegetation of ['forest', 'jungle', 'marsh'] as const) {
        expect(share((tile) => tile.vegetation === vegetation)).toBeGreaterThan(0.005);
      }
      expect(share((tile) => tile.relief === 'mountains')).toBeGreaterThan(0.03);
      expect(share((tile) => tile.relief === 'mountains')).toBeLessThan(0.08);
      expect(share((tile) => tile.relief === 'hills')).toBeGreaterThan(0.1);
      expect(share((tile) => tile.vegetation === 'forest')).toBeGreaterThan(0.1);
      expect(share((tile) => tile.terrain === 'snow' || tile.terrain === 'tundra')).toBeLessThan(0.25);
      expect(share((tile) => tile.terrain === 'desert')).toBeLessThan(0.25);
    }
    // A world may lack one kind (no land near a pole, no snow), but the generator makes them all.
    for (const kind of ['grassland', 'plains', 'desert', 'tundra', 'snow', 'forest', 'jungle', 'marsh']) {
      expect(seen).toContain(kind);
    }
  });

  it('starts every people on fertile land, never on ice, tundra or desert', () => {
    const firstRows: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const map = generateMap({ seed, size: 'standard' });
      const starts = chooseStartingPositions(map, 5, seed);
      for (const start of starts) {
        expect(['grassland', 'plains']).toContain(map.tiles[start]?.terrain);
      }
      firstRows.push(Math.floor((starts[0] as number) / map.width));
    }
    // The first start (the human's) is not always taken from the same edge of the map.
    expect(Math.max(...firstRows) - Math.min(...firstRows)).toBeGreaterThan(54 / 4);
  });

  it('places distinct starts on passable land with local room', () => {
    const map = generateMap({ seed: 42, size: 'small' });
    const starts = chooseStartingPositions(map, 5);
    expect(new Set(starts).size).toBe(5);
    for (const start of starts) {
      const tile = map.tiles[start];
      expect(tile).toBeDefined();
      expect(tile?.terrain).not.toBe('ocean');
      expect(tile?.terrain).not.toBe('coast');
      expect(tile?.relief).not.toBe('mountains');
      const localLand = tilesInRange(map, start, 2).filter((index) => {
        const local = map.tiles[index];
        return local !== undefined && local.terrain !== 'ocean' && local.terrain !== 'coast' && local.relief !== 'mountains';
      });
      expect(localLand.length).toBeGreaterThanOrEqual(12);
    }
    for (let left = 0; left < starts.length; left++) {
      for (let right = left + 1; right < starts.length; right++) {
        expect(distance(map, starts[left] as number, starts[right] as number)).toBeGreaterThan(7);
      }
    }
  });
});
