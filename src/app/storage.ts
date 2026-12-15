import type { GameState, LoadResult } from '../engine/contract';
import { engine } from './engine';

export type SaveSlot = 'auto' | 'manual';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const SLOT_KEYS: Record<SaveSlot, string> = {
  auto: 'projet-4x:save:auto',
  manual: 'projet-4x:save:manual',
};

const GZIP_PREFIX = 'gz:';
const RAW_PREFIX = 'raw:';

function getDefaultStorage(): KeyValueStorage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function runByteStream(
  input: Uint8Array<ArrayBuffer>,
  transform: ReadableWritablePair<Uint8Array, BufferSource>,
): Promise<Uint8Array> {
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(input);
      controller.close();
    },
  });
  const reader = source.pipeThrough(transform).getReader();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    totalLength += value.byteLength;
  }
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

export async function encodeForStorage(json: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') {
    return `${RAW_PREFIX}${json}`;
  }
  const encoded = new TextEncoder().encode(json) as Uint8Array<ArrayBuffer>;
  const compressed = await runByteStream(encoded, new CompressionStream('gzip'));
  return `${GZIP_PREFIX}${bytesToBase64(compressed)}`;
}

export async function decodeFromStorage(payload: string): Promise<string | null> {
  try {
    if (payload.startsWith(GZIP_PREFIX)) {
      if (typeof DecompressionStream === 'undefined') return null;
      const compressed = base64ToBytes(payload.slice(GZIP_PREFIX.length));
      const decompressed = await runByteStream(compressed, new DecompressionStream('gzip'));
      return new TextDecoder().decode(decompressed);
    }
    if (payload.startsWith(RAW_PREFIX)) {
      return payload.slice(RAW_PREFIX.length);
    }
    return payload;
  } catch {
    return null;
  }
}

export function hasSavedGame(
  slot: SaveSlot,
  storage: KeyValueStorage | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(SLOT_KEYS[slot]);
    return raw !== null && raw.length > 0;
  } catch {
    return false;
  }
}

export async function saveToSlot(
  slot: SaveSlot,
  state: GameState,
  storage: KeyValueStorage | null = getDefaultStorage(),
): Promise<boolean> {
  if (!storage) return false;
  try {
    const json = engine.serialize(state);
    const encoded = await encodeForStorage(json);
    storage.setItem(SLOT_KEYS[slot], encoded);
    return true;
  } catch {
    return false;
  }
}

export async function loadFromSlot(
  slot: SaveSlot,
  storage: KeyValueStorage | null = getDefaultStorage(),
): Promise<LoadResult> {
  if (!storage) {
    return { ok: false, reason: 'Unreadable' };
  }
  let raw: string | null;
  try {
    raw = storage.getItem(SLOT_KEYS[slot]);
  } catch {
    return { ok: false, reason: 'Unreadable' };
  }
  if (!raw) {
    return { ok: false, reason: 'Unreadable' };
  }

  const json = await decodeFromStorage(raw);
  if (json === null) {
    return { ok: false, reason: 'Unreadable' };
  }

  return engine.deserialize(json);
}

export function serializeToReadableJson(state: GameState): string {
  return engine.serialize(state);
}

export function downloadSaveFile(state: GameState): void {
  const json = serializeToReadableJson(state);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `projet-4x-tour-${state.turn}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export async function importSaveFile(file: File): Promise<LoadResult> {
  try {
    const text = await file.text();
    return engine.deserialize(text);
  } catch {
    return { ok: false, reason: 'Unreadable' };
  }
}
