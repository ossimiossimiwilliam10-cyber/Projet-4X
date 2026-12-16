/**
 * The salts of the counter-based draws (src/engine/random.ts): one per kind of draw, never two
 * kinds on the same salt, or their draws would be the same. A normal draw also takes the next
 * salt: leave a gap after it.
 *
 * Each builder adds salts only in their own range:
 *  - 1 to 999: the skeleton (Claude);
 *  - 1000 to 1999: the life (Codex, src/engine/people/);
 *  - 2000 to 2999: time, memory and decor (DeepSeek, src/engine/time/).
 * random.test.ts checks that no two salts are equal.
 */
export const SALTS = {
  // 1 to 999: the skeleton
  stubCharacter: 1,
} as const;
