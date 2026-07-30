import { createHash } from 'node:crypto';

/**
 * The rules a post has to pass before anybody sees it.
 *
 * Pure functions over plain values, deliberately: every one of these decides whether a
 * supporter's words are published, and a rule that can only be exercised through an HTTP
 * request is a rule nobody exercises. The moderation queue is only as good as these are.
 */

export interface BlockedWordEntry {
  word: string;
  severity: 'block' | 'flag';
}

export type ContentVerdict =
  | { outcome: 'publish' }
  /** Published, but reported for a person to look at. */
  | { outcome: 'flag'; matched: string }
  | { outcome: 'refuse'; matched: string };

/**
 * Normalises text before matching against the blocked-word list.
 *
 * Three things, each of which is a way past a naive list:
 *
 * - **Case and Arabic diacritics.** Arabic text carries optional vowel marks that change the
 *   bytes without changing the word, so a list matching raw bytes misses `كـلـمة` written
 *   with them and catches it without.
 * - **Arabic letter variants.** أ إ آ are all ا to a reader; ة is ه at the end of a word; ى
 *   is ي. Anybody trying to get a word past a filter will use one of these first.
 * - **Repeated characters and separators.** `s.h.i.t` and `shiiiit` are the same word to
 *   everyone except a substring match.
 *
 * This is not a defence against a determined person — nothing at this layer is. It is the
 * thing that stops the ordinary case from reaching a supporter's screen while a moderator is
 * asleep.
 */
export function normaliseForMatching(text: string): string {
  return (
    text
      .toLowerCase()
      // Arabic diacritics (tashkīl) and the tatweel elongation character.
      .replace(/[ً-ْـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىی]/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      // Anything that is not a letter or a digit, in any script.
      .replace(/[^\p{L}\p{N}]+/gu, '')
      // Three of the same character in a row become one. Two are left alone, because plenty
      // of ordinary words have a genuine double letter.
      .replace(/(.)\1{2,}/gu, '$1')
  );
}

/**
 * Checks a body against the blocked-word list.
 *
 * `block` beats `flag`: if a post trips both, it is refused. The alternative — publishing
 * because a milder word matched first — would be an ordering bug with a supporter's screen on
 * the other end of it.
 */
export function screen(body: string, words: readonly BlockedWordEntry[]): ContentVerdict {
  const haystack = normaliseForMatching(body);

  let flagged: string | null = null;
  for (const entry of words) {
    const needle = normaliseForMatching(entry.word);
    if (needle.length === 0 || !haystack.includes(needle)) continue;
    if (entry.severity === 'block') return { outcome: 'refuse', matched: entry.word };
    flagged ??= entry.word;
  }

  return flagged ? { outcome: 'flag', matched: flagged } : { outcome: 'publish' };
}

/**
 * The fingerprint used to catch the same message posted repeatedly.
 *
 * Over the *normalised* text, so changing a full stop or adding a letter does not defeat it —
 * which is exactly what somebody spamming a match thread does after the first refusal.
 */
export function bodyFingerprint(body: string): string {
  return createHash('sha256').update(normaliseForMatching(body)).digest('hex');
}

/** How many posts a supporter may make, and how close together. */
export interface RateLimit {
  /** Shortest gap between two posts. */
  minIntervalMs: number;
  /** Most posts in the rolling window. */
  maxInWindow: number;
  windowMs: number;
}

export const SUPPORTER_POST_LIMIT: RateLimit = {
  // Twenty seconds. Slow enough to stop a flood, fast enough that a supporter reacting to a
  // goal and then to the celebration is not told off for it.
  minIntervalMs: 20_000,
  maxInWindow: 15,
  windowMs: 60 * 60 * 1000,
};

export type RateVerdict =
  | { allowed: true }
  | { allowed: false; reason: 'too_fast'; retryAfterMs: number }
  | { allowed: false; reason: 'too_many'; retryAfterMs: number };

/**
 * Whether a supporter may post right now.
 *
 * Takes the timestamps rather than reading them, so every branch is testable at an exact
 * moment. `recent` is newest-first, which is the order the query returns.
 */
export function checkRate(
  recent: readonly Date[],
  now: Date,
  limit: RateLimit = SUPPORTER_POST_LIMIT,
): RateVerdict {
  const last = recent[0];
  if (last) {
    const since = now.getTime() - last.getTime();
    if (since < limit.minIntervalMs) {
      return {
        allowed: false,
        reason: 'too_fast',
        retryAfterMs: limit.minIntervalMs - since,
      };
    }
  }

  const windowStart = now.getTime() - limit.windowMs;
  const inWindow = recent.filter((d) => d.getTime() > windowStart);
  if (inWindow.length >= limit.maxInWindow) {
    // When the oldest post in the window falls out, there is room again. Telling somebody
    // "try later" without saying how much later is how a rate limit reads as a ban.
    const oldest = inWindow[inWindow.length - 1]!;
    return {
      allowed: false,
      reason: 'too_many',
      retryAfterMs: oldest.getTime() + limit.windowMs - now.getTime(),
    };
  }

  return { allowed: true };
}

/** Rounded up, because "wait 0 seconds" is not an instruction. */
export function waitMessage(retryAfterMs: number): string {
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  if (seconds < 60) return `Wait ${seconds} seconds before posting again.`;
  const minutes = Math.ceil(seconds / 60);
  return `Wait ${minutes} minute${minutes === 1 ? '' : 's'} before posting again.`;
}
