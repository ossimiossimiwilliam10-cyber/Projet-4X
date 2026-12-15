import { describe, expect, it } from 'vitest';
import { formatLoadError } from '../ui/labels';
import { engine } from './engine';
import {
  encodeForStorage,
  hasSavedGame,
  loadFromSlot,
  saveToSlot,
  type KeyValueStorage,
} from './storage';

function createFakeStorage(): KeyValueStorage & { dump(): Record<string, string> } {
  const store = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    dump(): Record<string, string> {
      return Object.fromEntries(store.entries());
    },
  };
}

describe('storage (compressed browser persistence)', () => {
  it('round-trips a saved game with gzip compression in fake localStorage', async () => {
    const fakeStorage = createFakeStorage();
    const state = engine.newGame({
      seed: 20261215,
      mapSize: 'large',
      opponents: 4,
    });

    expect(hasSavedGame('manual', fakeStorage)).toBe(false);

    const saved = await saveToSlot('manual', state, fakeStorage);
    expect(saved).toBe(true);
    expect(hasSavedGame('manual', fakeStorage)).toBe(true);

    const rawJson = engine.serialize(state);
    const storedEntries = Object.values(fakeStorage.dump());
    expect(storedEntries).toHaveLength(1);
    const payload = storedEntries[0]!;
    expect(payload.startsWith('gz:')).toBe(true);
    expect(payload.length).toBeLessThan(rawJson.length * 0.35);

    const loaded = await loadFromSlot('manual', fakeStorage);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state).toEqual(state);
  });

  it('refuses missing, corrupted, or wrong-version saves with clear French messages', async () => {
    const fakeStorage = createFakeStorage();

    const missing = await loadFromSlot('auto', fakeStorage);
    expect(missing).toEqual({ ok: false, reason: 'Unreadable' });
    if (!missing.ok) {
      expect(formatLoadError(missing)).toContain('illisible');
    }

    fakeStorage.setItem('projet-4x:save:manual', 'gz:%%%corrupted%%%');
    const corrupted = await loadFromSlot('manual', fakeStorage);
    expect(corrupted).toEqual({ ok: false, reason: 'Unreadable' });

    const baseState = engine.newGame({
      seed: 101,
      mapSize: 'small',
      opponents: 1,
    });
    const futureEncoded = await encodeForStorage(
      JSON.stringify({ ...baseState, version: 42 }),
    );
    fakeStorage.setItem('projet-4x:save:manual', futureEncoded);

    const wrongVersion = await loadFromSlot('manual', fakeStorage);
    expect(wrongVersion).toEqual({
      ok: false,
      reason: 'WrongVersion',
      found: 42,
      expected: 1,
    });
    if (!wrongVersion.ok) {
      const msg = formatLoadError(wrongVersion);
      expect(msg).toContain('v42');
      expect(msg).toContain('v1');
    }
  });
});
