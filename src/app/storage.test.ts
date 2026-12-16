import { describe, expect, it } from 'vitest';
import { engine } from './engine';
import { decodeLegacyPayload, encodeLegacyPayload, gunzipText, gzipText } from './storage';

describe('storage (compression et ancien format)', () => {
  it('compresses JSON in gzip bytes and reads it back exactly', async () => {
    const state = engine.newGame({ seed: 20261215, mapSize: 'large', opponents: 4 });
    const json = engine.serialize(state);

    const gzipped = await gzipText(json);
    expect(gzipped.length).toBeLessThan(json.length * 0.35);
    expect(await gunzipText(gzipped)).toBe(json);
  });

  it('reads plain bytes as they are, and refuses damaged gzip', async () => {
    const plain = new TextEncoder().encode('{"version":2}');
    expect(await gunzipText(plain)).toBe('{"version":2}');
    const damaged = new Uint8Array([0x1f, 0x8b, 0x00, 0x01]);
    expect(await gunzipText(damaged)).toBeNull();
  });

  it('round-trips the old base64 gzip format for the legacy recovery', async () => {
    const state = engine.newGame({ seed: 7, mapSize: 'small', opponents: 1 });
    const json = engine.serialize(state);
    const legacy = await encodeLegacyPayload(json);
    expect(legacy.startsWith('gz:')).toBe(true);
    expect(await decodeLegacyPayload(legacy)).toBe(json);
  });

  it('reads the old raw and plain formats, and refuses garbage', async () => {
    expect(await decodeLegacyPayload('raw:{"version":2}')).toBe('{"version":2}');
    expect(await decodeLegacyPayload('{"version":2}')).toBe('{"version":2}');
    expect(await decodeLegacyPayload('gz:%%%corrupted%%%')).toBeNull();
  });
});
