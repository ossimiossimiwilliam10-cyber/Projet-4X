import type { GameState, LoadResult } from '../contract';
import { SAVE_VERSION } from '../state';
import { MIGRATIONS } from './migrations';
import { isGameState, isRecord } from './validate';

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

function readVersion(value: unknown): number | null {
  return isRecord(value) && typeof value.version === 'number' && Number.isFinite(value.version)
    ? value.version
    : null;
}

/**
 * Reads a saved game back.
 *
 * The chain: a save of format N goes through every migration from N to SAVE_VERSION, in order,
 * then through the full validation of `isGameState`. A save newer than the game is refused with
 * `WrongVersion`; a save too old to be brought forward, or a damaged one, with `Unreadable`.
 */
export function deserialize(text: string): LoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, reason: 'Unreadable' };
  }

  const version = readVersion(parsed);
  if (version === null) return { ok: false, reason: 'Unreadable' };
  if (version > SAVE_VERSION) {
    return { ok: false, reason: 'WrongVersion', found: version, expected: SAVE_VERSION };
  }

  let current = parsed as Record<string, unknown>;
  for (;;) {
    const currentVersion = readVersion(current);
    if (currentVersion === null) return { ok: false, reason: 'Unreadable' };
    if (currentVersion === SAVE_VERSION) break;
    const migration = MIGRATIONS.find((candidate) => candidate.from === currentVersion);
    if (migration === undefined) return { ok: false, reason: 'Unreadable' };
    current = migration.migrate(current);
    if (readVersion(current) !== migration.to) return { ok: false, reason: 'Unreadable' };
  }

  return isGameState(current) ? { ok: true, state: current } : { ok: false, reason: 'Unreadable' };
}
