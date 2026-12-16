import type { GameState, LoadResult } from '../engine/contract';
import { engine } from './engine';
import {
  decodeLegacyPayload,
  getDefaultStorage,
  gzipText,
  gunzipText,
  LEGACY_SLOT_KEYS,
  type KeyValueStorage,
  type SaveSlot,
} from './storage';

/**
 * The vault: the drawers of saved games, in IndexedDB.
 *
 * Two stores: `drawers` keeps the cards (name, type, turn, people, date, format, size — never
 * the game itself, so listing stays fast even with huge games), and `games` keeps the gzip
 * bytes, without base64. One save = one transaction: never a card without its data, never data
 * without its card. Without IndexedDB (some private modes), everything here fails gracefully
 * and the game keeps running, with export and import still possible.
 */

const DB_NAME = 'projet-4x';
const DB_VERSION = 1;
const DRAWERS_STORE = 'drawers';
const GAMES_STORE = 'games';
/** How many automatic saves are kept; the fourth erases the oldest. */
const AUTO_KEEP = 3;

export type SaveDrawerType = 'auto' | 'manual';

/** The card of a drawer, as shown in the list: small, so listing never reads the games. */
export interface SaveDrawer {
  id: number;
  name: string;
  type: SaveDrawerType;
  turn: number;
  /** The player's people, as William reads it. */
  peopleName: string;
  /** Milliseconds since the epoch, when the drawer was written. */
  date: number;
  /** The save format of the game inside. */
  format: number;
  /** The size of the stored data, in bytes (gzip). */
  size: number;
}

export type SaveFailure = 'Unavailable' | 'QuotaExceeded';
export type SaveResult = { ok: true; drawer: SaveDrawer } | { ok: false; reason: SaveFailure };

/** A drawer with its game, loaded and verified. */
export interface DrawerGame {
  drawer: SaveDrawer;
  /** `ok: true` gives the game; otherwise the drawer exists but its data cannot be read. */
  result: LoadResult;
}

/** The newest automatic save that loads, with how many newer ones were skipped. */
export interface LatestAutoGame {
  game: DrawerGame;
  skipped: number;
}

export interface LegacyMigrationResult {
  /** Old saves copied into drawers and erased from localStorage. */
  migrated: number;
  /** Old saves that could not be verified: they stay where they are. */
  kept: number;
}

/** Everything the session needs from the vault, so tests can inject their own. */
export interface SaveVault {
  available(): Promise<boolean>;
  saveDrawer(state: GameState, options: { type: SaveDrawerType; name?: string }): Promise<SaveResult>;
  saveAutoDrawer(state: GameState): Promise<SaveResult>;
  listDrawers(): Promise<SaveDrawer[]>;
  loadDrawer(id: number): Promise<DrawerGame | null>;
  loadLatestAuto(): Promise<LatestAutoGame | null>;
  deleteDrawer(id: number): Promise<boolean>;
  migrateLegacySaves(storage: KeyValueStorage | null): Promise<LegacyMigrationResult>;
  requestPersistence(): Promise<boolean>;
}

/** The card as it is written: IndexedDB generates the id (autoIncrement). */
type DrawerRecord = Omit<SaveDrawer, 'id'>;
interface GameRecord {
  id: number;
  data: ArrayBuffer;
}

function isQuotaExceeded(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
  });
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DRAWERS_STORE)) {
          db.createObjectStore(DRAWERS_STORE, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(GAMES_STORE)) {
          db.createObjectStore(GAMES_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function defaultDrawerName(state: GameState): string {
  const peopleName = state.players[0]?.peopleName ?? 'Peuple';
  return `Tour ${state.turn} — ${peopleName}`;
}

function newestFirst(a: SaveDrawer, b: SaveDrawer): number {
  return b.date - a.date || b.id - a.id;
}

async function prepareDrawerRecord(
  state: GameState,
  options: { type: SaveDrawerType; name?: string },
): Promise<{ record: DrawerRecord; data: ArrayBuffer }> {
  const json = engine.serialize(state);
  const data = await gzipText(json);
  const record: DrawerRecord = {
    name: options.name ?? defaultDrawerName(state),
    type: options.type,
    turn: state.turn,
    peopleName: state.players[0]?.peopleName ?? '',
    date: Date.now(),
    format: state.version,
    size: data.byteLength,
  };
  // The bytes are copied into an ArrayBuffer, as IndexedDB stores them.
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  return { record, data: buffer };
}

async function writeDrawer(
  db: IDBDatabase,
  state: GameState,
  options: { type: SaveDrawerType; name?: string },
): Promise<SaveDrawer> {
  const { record, data } = await prepareDrawerRecord(state, options);
  // One transaction: the card and its data are written together, or not at all.
  const transaction = db.transaction([DRAWERS_STORE, GAMES_STORE], 'readwrite');
  const drawers = transaction.objectStore(DRAWERS_STORE);
  const games = transaction.objectStore(GAMES_STORE);
  const id = (await requestToPromise(drawers.add(record))) as number;
  await requestToPromise(games.put({ id, data } satisfies GameRecord));
  await transactionDone(transaction);
  return { ...record, id };
}

function listAutoDrawers(db: IDBDatabase): Promise<SaveDrawer[]> {
  const transaction = db.transaction([DRAWERS_STORE], 'readonly');
  return requestToPromise(transaction.objectStore(DRAWERS_STORE).getAll()).then((all) =>
    (all as SaveDrawer[]).filter((drawer) => drawer.type === 'auto').sort(newestFirst),
  );
}

async function readGame(db: IDBDatabase, drawer: SaveDrawer): Promise<DrawerGame> {
  const transaction = db.transaction([GAMES_STORE], 'readonly');
  const record = await requestToPromise(transaction.objectStore(GAMES_STORE).get(drawer.id));
  if (record === undefined) {
    return { drawer, result: { ok: false, reason: 'Unreadable' } };
  }
  const json = await gunzipText(new Uint8Array((record as GameRecord).data));
  if (json === null) {
    return { drawer, result: { ok: false, reason: 'Unreadable' } };
  }
  return { drawer, result: engine.deserialize(json) };
}

async function withDb<T>(run: (db: IDBDatabase) => Promise<T>): Promise<T | null> {
  const db = await openDatabase();
  if (db === null) return null;
  try {
    return await run(db);
  } finally {
    db.close();
  }
}

/** The real vault, on IndexedDB. */
export const vault: SaveVault = {
  async available(): Promise<boolean> {
    const db = await openDatabase();
    if (db === null) return false;
    db.close();
    return true;
  },

  async saveDrawer(state, options): Promise<SaveResult> {
    const db = await openDatabase();
    if (db === null) return { ok: false, reason: 'Unavailable' };
    try {
      const drawer = await writeDrawer(db, state, options);
      return { ok: true, drawer };
    } catch (error) {
      if (isQuotaExceeded(error)) return { ok: false, reason: 'QuotaExceeded' };
      return { ok: false, reason: 'Unavailable' };
    } finally {
      db.close();
    }
  },

  async saveAutoDrawer(state): Promise<SaveResult> {
    const db = await openDatabase();
    if (db === null) return { ok: false, reason: 'Unavailable' };
    try {
      // Compression first, outside any transaction: it awaits real work, which would let the
      // transaction close before the writes.
      const { record, data } = await prepareDrawerRecord(state, { type: 'auto' });
      // One transaction: drop the old surplus, write the new one — the fourth erases the oldest.
      const transaction = db.transaction([DRAWERS_STORE, GAMES_STORE], 'readwrite');
      const drawers = transaction.objectStore(DRAWERS_STORE);
      const games = transaction.objectStore(GAMES_STORE);
      const existing = (await requestToPromise(drawers.getAll())) as SaveDrawer[];
      const autos = existing.filter((drawer) => drawer.type === 'auto').sort(newestFirst);
      for (const surplus of autos.slice(AUTO_KEEP - 1)) {
        drawers.delete(surplus.id);
        games.delete(surplus.id);
      }
      const id = (await requestToPromise(drawers.add(record))) as number;
      await requestToPromise(games.put({ id, data } satisfies GameRecord));
      await transactionDone(transaction);
      return { ok: true, drawer: { ...record, id } };
    } catch (error) {
      if (isQuotaExceeded(error)) return { ok: false, reason: 'QuotaExceeded' };
      return { ok: false, reason: 'Unavailable' };
    } finally {
      db.close();
    }
  },

  async listDrawers(): Promise<SaveDrawer[]> {
    const listed = await withDb(async (db) => {
      const transaction = db.transaction([DRAWERS_STORE], 'readonly');
      const all = (await requestToPromise(transaction.objectStore(DRAWERS_STORE).getAll())) as SaveDrawer[];
      return [...all].sort(newestFirst);
    });
    return listed ?? [];
  },

  async loadDrawer(id): Promise<DrawerGame | null> {
    return withDb(async (db) => {
      const transaction = db.transaction([DRAWERS_STORE], 'readonly');
      const record = await requestToPromise(transaction.objectStore(DRAWERS_STORE).get(id));
      if (record === undefined) return null;
      return readGame(db, record as SaveDrawer);
    });
  },

  async loadLatestAuto(): Promise<LatestAutoGame | null> {
    const db = await openDatabase();
    if (db === null) return null;
    try {
      const autos = await listAutoDrawers(db);
      let skipped = 0;
      for (const drawer of autos) {
        const game = await readGame(db, drawer);
        if (game.result.ok) return { game, skipped };
        skipped += 1;
      }
      return null;
    } finally {
      db.close();
    }
  },

  async deleteDrawer(id): Promise<boolean> {
    return (await withDb(async (db) => {
      const transaction = db.transaction([DRAWERS_STORE, GAMES_STORE], 'readwrite');
      transaction.objectStore(DRAWERS_STORE).delete(id);
      transaction.objectStore(GAMES_STORE).delete(id);
      await transactionDone(transaction);
      return true;
    })) ?? false;
  },

  async migrateLegacySaves(storage): Promise<LegacyMigrationResult> {
    if (storage === null) return { migrated: 0, kept: 0 };
    let migrated = 0;
    let kept = 0;
    const slots = ['auto', 'manual'] as const satisfies readonly SaveSlot[];
    for (const slot of slots) {
      const key = LEGACY_SLOT_KEYS[slot];
      let raw: string | null;
      try {
        raw = storage.getItem(key);
      } catch {
        raw = null;
      }
      if (raw === null || raw.length === 0) continue;

      // Re-read and verify before anything is erased: a broken old save stays where it is.
      const json = await decodeLegacyPayload(raw);
      if (json === null) { kept += 1; continue; }
      const result = engine.deserialize(json);
      if (!result.ok) { kept += 1; continue; }
      const save = await this.saveDrawer(result.state, { type: slot });
      if (!save.ok) { kept += 1; continue; }

      try {
        storage.removeItem(key);
        migrated += 1;
      } catch {
        kept += 1;
      }
    }
    return { migrated, kept };
  },

  async requestPersistence(): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        return await navigator.storage.persist();
      }
    } catch {
      return false;
    }
    return false;
  },
};

/** Where the old saves wait to be copied, at first launch. */
export const defaultLegacyStorage = (): KeyValueStorage | null => getDefaultStorage();
