import type { GameState, LoadResult } from '../engine/contract';
import { engine } from './engine';

/**
 * A key-value store like `localStorage`: used to read the two saves of the old format
 * (`projet-4x:save:auto` and `projet-4x:save:manual`) once, and for the tests.
 */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SaveSlot = 'auto' | 'manual';

/** Where the old format kept its two saves, before the drawers took over. */
export const LEGACY_SLOT_KEYS: Record<SaveSlot, string> = {
  auto: 'projet-4x:save:auto',
  manual: 'projet-4x:save:manual',
};

export function getDefaultStorage(): KeyValueStorage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Gzip, without base64: the drawers keep the bytes as they are.

const GZIP_MAGIC_FIRST = 0x1f;
const GZIP_MAGIC_SECOND = 0x8b;

async function runByteStream(
  input: Uint8Array,
  transform: ReadableWritablePair<Uint8Array, BufferSource>,
): Promise<Uint8Array> {
  // A copy onto a plain ArrayBuffer, so the stream below sees a real BufferSource.
  const bytes = new Uint8Array(input);
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(bytes);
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

/** Compresses JSON into gzip bytes; without CompressionStream, the plain UTF-8 bytes. */
export async function gzipText(json: string): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') {
    return new TextEncoder().encode(json);
  }
  const encoded = new TextEncoder().encode(json);
  return runByteStream(encoded, new CompressionStream('gzip'));
}

/** Reads back what `gzipText` wrote (gzip detected by its magic bytes), or null if damaged. */
export async function gunzipText(data: Uint8Array): Promise<string | null> {
  try {
    if (data.length >= 2 && data[0] === GZIP_MAGIC_FIRST && data[1] === GZIP_MAGIC_SECOND) {
      if (typeof DecompressionStream === 'undefined') return null;
      const decompressed = await runByteStream(data, new DecompressionStream('gzip'));
      return new TextDecoder().decode(decompressed);
    }
    return new TextDecoder().decode(data);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// The old localStorage format: `gz:<base64>`, `raw:<json>` or plain JSON.

const GZIP_PREFIX = 'gz:';
const RAW_PREFIX = 'raw:';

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

/** Encodes a save the way the old format stored it, so the tests can write old saves. */
export async function encodeLegacyPayload(json: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') {
    return `${RAW_PREFIX}${json}`;
  }
  const compressed = await gzipText(json);
  return `${GZIP_PREFIX}${bytesToBase64(compressed)}`;
}

/** Decodes an old save: gzip, raw or plain JSON; null if it cannot be read. */
export async function decodeLegacyPayload(payload: string): Promise<string | null> {
  try {
    if (payload.startsWith(GZIP_PREFIX)) {
      const compressed = base64ToBytes(payload.slice(GZIP_PREFIX.length));
      return gunzipText(compressed);
    }
    if (payload.startsWith(RAW_PREFIX)) {
      return payload.slice(RAW_PREFIX.length);
    }
    return payload;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// File export and import: unchanged, readable JSON.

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
