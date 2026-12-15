import { describe, expect, it } from 'vitest';
import { createRng, nextFloat, nextInt, pick, type RngState } from './rng';

function sequence(seed: number, length: number): number[] {
  let state: RngState = createRng(seed);
  const values: number[] = [];
  for (let i = 0; i < length; i++) {
    const [value, next] = nextFloat(state);
    values.push(value);
    state = next;
  }
  return values;
}

describe('rng', () => {
  it('same seed, same sequence', () => {
    expect(sequence(42, 50)).toEqual(sequence(42, 50));
  });

  it('different seeds, different sequences', () => {
    expect(sequence(1, 10)).not.toEqual(sequence(2, 10));
  });

  it('floats stay in [0, 1)', () => {
    for (const value of sequence(7, 10_000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('integers stay in [min, maxExclusive) and cover the range', () => {
    let state = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2_000; i++) {
      const [value, next] = nextInt(state, -2, 3);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThan(3);
      seen.add(value);
      state = next;
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
  });

  it('the state is a plain number, so a saved game continues the same sequence', () => {
    const [, afterOne] = nextFloat(createRng(99));
    const restored = JSON.parse(JSON.stringify({ rng: afterOne })) as { rng: RngState };
    expect(nextFloat(restored.rng)).toEqual(nextFloat(afterOne));
  });

  it('refuses empty ranges and empty arrays', () => {
    expect(() => nextInt(createRng(1), 5, 5)).toThrow(RangeError);
    expect(() => pick(createRng(1), [])).toThrow(RangeError);
  });

  it('pick returns an element of the array', () => {
    const [item] = pick(createRng(5), ['a', 'b', 'c'] as const);
    expect(['a', 'b', 'c']).toContain(item);
  });
});
