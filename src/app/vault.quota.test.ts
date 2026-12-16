/// <reference types="node" />
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { engine } from './engine';
import { vault } from './vault';

// The compression fails as if the disk were full: the vault must say « QuotaExceeded »
// and leave no drawer behind (never a card without its data).
vi.mock('./storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./storage')>();
  return {
    ...actual,
    gzipText: async (): Promise<Uint8Array> => {
      throw new DOMException('Quota dépassé', 'QuotaExceededError');
    },
  };
});

beforeEach(() => {
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = new IDBFactory();
});

describe('le coffre quand la place manque', () => {
  it('rend QuotaExceeded et n’écrit aucun tiroir', async () => {
    const state = engine.newGame({ seed: 6, mapSize: 'small', opponents: 1 });
    const result = await vault.saveDrawer(state, { type: 'manual' });
    expect(result).toEqual({ ok: false, reason: 'QuotaExceeded' });
    expect(await vault.listDrawers()).toEqual([]);
    expect(await vault.loadLatestAuto()).toBeNull();
  });
});
