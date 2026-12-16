/// <reference types="node" />
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameState } from '../engine/contract';
import { emptyLife } from '../engine/life/empty';
import { SAVE_VERSION } from '../engine/state';
import { engine } from './engine';
import { encodeLegacyPayload, LEGACY_SLOT_KEYS, type KeyValueStorage } from './storage';
import { vault } from './vault';

const DB_NAME = 'projet-4x';

function resetVault(): void {
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = new IDBFactory();
}

function createMemoryStorage(): KeyValueStorage & { keys(): string[] } {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
    keys: () => [...store.keys()],
  };
}

async function putRawGame(id: number, data: ArrayBuffer): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('open failed'));
  });
  const transaction = db.transaction(['games'], 'readwrite');
  const put = transaction.objectStore('games').put({ id, data });
  await new Promise<void>((resolve, reject) => {
    put.onsuccess = () => resolve();
    put.onerror = () => reject(put.error ?? new Error('put failed'));
  });
  db.close();
}

/** A state with 400 × 250 = 100 000 tiles and visibility arrays of the right size: a storage test, not a playable game. */
function buildHugeState(): GameState {
  const width = 400;
  const height = 250;
  const tileCount = width * height;
  const grounds = ['grassland', 'plains', 'desert'] as const;
  const tiles = Array.from({ length: tileCount }, (_, index) => ({
    terrain: grounds[index % grounds.length]!,
    relief: 'flat' as const,
    vegetation: 'none' as const,
    owner: null,
    improvement: null,
  }));
  const visibility = new Array<0 | 1 | 2>(tileCount).fill(2);
  return {
    version: SAVE_VERSION,
    seed: 1,
    rng: 1,
    turn: 1,
    currentPlayer: 0,
    map: { width, height, tiles },
    players: [
      { id: 0, kind: 'human', people: 'aveloriens', peopleName: 'Avéloriens', visibility: [...visibility], citiesFounded: 0 },
      { id: 1, kind: 'ai', people: 'brumelins', peopleName: 'Brumelins', visibility: [...visibility], citiesFounded: 0 },
    ],
    units: [{ id: 1, type: 'settlers', owner: 0, tile: 0, movesLeft: 2, destination: null, skipped: false, work: null }],
    cities: [],
    nextUnitId: 2,
    nextCityId: 1,
    ...emptyLife(),
  };
}

beforeEach(() => {
  resetVault();
});

describe('le coffre (IndexedDB)', () => {
  it('crée un tiroir, le liste du plus récent au plus ancien, le charge et le supprime', async () => {
    const first = engine.newGame({ seed: 1, mapSize: 'small', opponents: 1 });
    const firstSave = await vault.saveDrawer(first, { type: 'manual' });
    expect(firstSave.ok).toBe(true);
    if (!firstSave.ok) return;
    expect(firstSave.drawer.name).toBe(`Tour ${first.turn} — ${first.players[0]?.peopleName ?? ''}`);

    const second = engine.newGame({ seed: 2, mapSize: 'small', opponents: 1 });
    const secondSave = await vault.saveDrawer(second, { type: 'manual', name: 'Ma partie' });
    expect(secondSave.ok).toBe(true);
    if (!secondSave.ok) return;

    const list = await vault.listDrawers();
    expect(list.map((drawer) => drawer.id)).toEqual([secondSave.drawer.id, firstSave.drawer.id]);
    expect(list[0]).toMatchObject({
      name: 'Ma partie',
      type: 'manual',
      turn: second.turn,
      format: SAVE_VERSION,
    });
    expect(list[0]!.size).toBeGreaterThan(0);
    expect(list[0]!.peopleName.length).toBeGreaterThan(0);
    expect(list[0]!.date).toBeGreaterThan(0);

    const game = await vault.loadDrawer(firstSave.drawer.id);
    expect(game?.result.ok).toBe(true);
    if (game?.result.ok) expect(game.result.state).toEqual(first);
    expect(game?.drawer.name).toBe(firstSave.drawer.name);

    expect(await vault.deleteDrawer(firstSave.drawer.id)).toBe(true);
    const after = await vault.listDrawers();
    expect(after.map((drawer) => drawer.id)).toEqual([secondSave.drawer.id]);
    expect(await vault.loadDrawer(firstSave.drawer.id)).toBeNull();
  });

  it('garde les 3 dernières sauvegardes automatiques, la quatrième efface la plus ancienne, sans toucher aux manuelles', async () => {
    const base = engine.newGame({ seed: 9, mapSize: 'small', opponents: 1 });
    const manual = await vault.saveDrawer(base, { type: 'manual', name: 'Manuelle' });
    expect(manual.ok).toBe(true);

    const savedIds: number[] = [];
    for (let turn = 1; turn <= 4; turn++) {
      const saved = await vault.saveAutoDrawer({ ...base, turn });
      expect(saved.ok).toBe(true);
      if (saved.ok) savedIds.push(saved.drawer.id);
    }

    const list = await vault.listDrawers();
    const autos = list.filter((drawer) => drawer.type === 'auto');
    expect(autos.map((drawer) => drawer.id)).toEqual([...savedIds.slice(1)].reverse());
    expect(list.some((drawer) => drawer.type === 'manual')).toBe(true);
    expect(await vault.loadDrawer(savedIds[0]!)).toBeNull();
  });

  it('« Continuer » prend la plus récente qui se charge, et retombe sur la précédente quand elle est illisible', async () => {
    const base = engine.newGame({ seed: 3, mapSize: 'small', opponents: 1 });
    const first = await vault.saveAutoDrawer({ ...base, turn: 1 });
    const second = await vault.saveAutoDrawer({ ...base, turn: 2 });
    const third = await vault.saveAutoDrawer({ ...base, turn: 3 });
    expect(first.ok && second.ok && third.ok).toBe(true);
    if (!(first.ok && second.ok && third.ok)) return;

    // The newest one is damaged: the game falls back to the previous one, and says how many were skipped.
    await putRawGame(third.drawer.id, new TextEncoder().encode('données corrompues').buffer as ArrayBuffer);
    const latest = await vault.loadLatestAuto();
    expect(latest).not.toBeNull();
    expect(latest?.skipped).toBe(1);
    expect(latest?.game.drawer.id).toBe(second.drawer.id);
    if (latest?.game.result.ok) expect(latest.game.result.state.turn).toBe(2);

    // All automatic saves damaged: nothing to continue.
    await putRawGame(second.drawer.id, new TextEncoder().encode('données corrompues').buffer as ArrayBuffer);
    await putRawGame(first.drawer.id, new TextEncoder().encode('données corrompues').buffer as ArrayBuffer);
    expect(await vault.loadLatestAuto()).toBeNull();
  });

  it('reprend les anciennes sauvegardes du localStorage, et laisse celle qui est illisible où elle est', async () => {
    const storage = createMemoryStorage();
    const good = engine.newGame({ seed: 11, mapSize: 'small', opponents: 1 });
    storage.setItem(LEGACY_SLOT_KEYS.auto, await encodeLegacyPayload(engine.serialize(good)));
    storage.setItem(LEGACY_SLOT_KEYS.manual, 'gz:%%%corrompu%%%');

    const result = await vault.migrateLegacySaves(storage);
    expect(result).toEqual({ migrated: 1, kept: 1 });

    // The broken old save stays in localStorage; the good one is gone and lives in a drawer now.
    expect(storage.keys()).toEqual([LEGACY_SLOT_KEYS.manual]);
    const list = await vault.listDrawers();
    expect(list).toHaveLength(1);
    expect(list[0]?.type).toBe('auto');
    const game = list[0] === undefined ? null : await vault.loadDrawer(list[0].id);
    expect(game?.result.ok).toBe(true);
    if (game?.result.ok) expect(game.result.state).toEqual(good);
  });

  it('refuse une sauvegarde d’une version plus récente que le jeu, avec la bonne raison', async () => {
    const state = engine.newGame({ seed: 12, mapSize: 'small', opponents: 1 });
    const future = { ...state, version: 99 } as GameState;
    const saved = await vault.saveDrawer(future, { type: 'manual' });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const game = await vault.loadDrawer(saved.drawer.id);
    expect(game?.result).toEqual({ ok: false, reason: 'WrongVersion', found: 99, expected: SAVE_VERSION });
  });

  it('sauvegarde et recharge une très grosse partie (100 000 cases) à l’identique', async () => {
    const huge = buildHugeState();
    const rawJson = engine.serialize(huge);
    const saved = await vault.saveDrawer(huge, { type: 'manual', name: 'Grosse partie' });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    const game = await vault.loadDrawer(saved.drawer.id);
    expect(game?.result.ok).toBe(true);
    if (!game?.result.ok) return;
    expect(game.result.state.map.tiles).toHaveLength(100_000);
    expect(game.result.state).toEqual(huge);
    console.info(`Très grosse partie : JSON ${rawJson.length} octets, gzip ${saved.drawer.size} octets`);
  }, 60_000);

  it('sans IndexedDB, répond calmement et le jeu continue sans lui', async () => {
    resetVault();
    const state = engine.newGame({ seed: 5, mapSize: 'small', opponents: 1 });
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;

    expect(await vault.available()).toBe(false);
    expect(await vault.saveDrawer(state, { type: 'manual' })).toEqual({ ok: false, reason: 'Unavailable' });
    expect(await vault.saveAutoDrawer(state)).toEqual({ ok: false, reason: 'Unavailable' });
    expect(await vault.listDrawers()).toEqual([]);
    expect(await vault.loadLatestAuto()).toBeNull();
    expect(await vault.loadDrawer(1)).toBeNull();
    expect(await vault.deleteDrawer(1)).toBe(false);
    expect(await vault.migrateLegacySaves(null)).toEqual({ migrated: 0, kept: 0 });
  });
});
