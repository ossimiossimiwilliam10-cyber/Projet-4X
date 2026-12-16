import { describe, expect, it } from 'vitest';
import { draw, drawInt, drawNormal, happens } from './random';
import { SALTS } from './salts';

describe('le hasard à compteur', () => {
  it('donne toujours le même nombre pour les mêmes entrées, et un autre si une entrée change', () => {
    const value = draw(42, 10, 7, 3);
    expect(draw(42, 10, 7, 3)).toBe(value);
    for (const other of [draw(43, 10, 7, 3), draw(42, 11, 7, 3), draw(42, 10, 8, 3), draw(42, 10, 7, 4)]) {
      expect(other).not.toBe(value);
    }
  });

  it('reste dans [0, 1) et se répartit également, jours négatifs compris', () => {
    const buckets = new Array<number>(10).fill(0);
    let count = 0;
    for (let day = -500; day < 500; day++) {
      for (let id = 1; id <= 100; id++) {
        const value = draw(2026, day, id, 11);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
        buckets[Math.floor(value * 10)]! += 1;
        count++;
      }
    }
    for (const bucket of buckets) expect(Math.abs(bucket / count - 0.1)).toBeLessThan(0.004);
  });

  it('ne lie pas deux sels voisins ni deux personnes voisines', () => {
    let agreeSalt = 0;
    let agreeId = 0;
    const total = 20000;
    for (let index = 0; index < total; index++) {
      if ((draw(5, index, 1, 20) < 0.5) === (draw(5, index, 1, 21) < 0.5)) agreeSalt++;
      if ((draw(5, 3, index, 20) < 0.5) === (draw(5, 3, index + 1, 20) < 0.5)) agreeId++;
    }
    expect(Math.abs(agreeSalt / total - 0.5)).toBeLessThan(0.02);
    expect(Math.abs(agreeId / total - 0.5)).toBeLessThan(0.02);
  });

  it('tire des entiers bornes comprises, des événements selon leur chance et une loi normale', () => {
    const seen = new Set<number>();
    let hits = 0;
    let sum = 0;
    let squares = 0;
    const total = 40000;
    for (let id = 0; id < total; id++) {
      seen.add(drawInt(2, 5, 9, 0, id, 30));
      if (happens(0.3, 9, 0, id, 31)) hits++;
      const normal = drawNormal(9, 0, id, 32);
      sum += normal;
      squares += normal * normal;
    }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
    expect(Math.abs(hits / total - 0.3)).toBeLessThan(0.01);
    expect(Math.abs(sum / total)).toBeLessThan(0.02);
    expect(Math.abs(squares / total - 1)).toBeLessThan(0.03);
  });

  it('n’a jamais deux sels égaux, et chaque sel est un entier positif', () => {
    const values = Object.values(SALTS) as number[];
    expect(new Set(values).size).toBe(values.length);
    for (const value of values) expect(Number.isInteger(value) && value > 0).toBe(true);
  });
});
