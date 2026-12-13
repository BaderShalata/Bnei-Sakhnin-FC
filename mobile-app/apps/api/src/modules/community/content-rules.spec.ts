import { describe, expect, it } from 'vitest';

import {
  bodyFingerprint,
  checkRate,
  normaliseForMatching,
  screen,
  waitMessage,
  type BlockedWordEntry,
} from './content-rules';

/**
 * The rules that decide whether a supporter's words are published.
 *
 * Tested without a database because none of them need one, and because the moderation queue is
 * only as good as these are. The interesting cases are all the ways round a naive filter — and
 * for an Arabic-first club, most of those are in the script rather than in the punctuation.
 */
const words = (...entries: [string, 'block' | 'flag'][]): BlockedWordEntry[] =>
  entries.map(([word, severity]) => ({ word, severity }));

describe('normalising before matching', () => {
  it('strips Arabic diacritics', () => {
    // Optional vowel marks change the bytes without changing the word. A list matching raw
    // bytes misses the marked spelling and catches the unmarked one, which is worse than
    // catching neither: it looks like it works.
    expect(normaliseForMatching('كَلِمَة')).toBe(normaliseForMatching('كلمة'));
  });

  it('treats the alef and ya variants as the same letter', () => {
    // أ إ آ are all ا to a reader, ة is ه at the end of a word, and ى is ي. Anybody trying
    // to get a word past a filter reaches for one of these first.
    expect(normaliseForMatching('أحمد')).toBe(normaliseForMatching('احمد'));
    expect(normaliseForMatching('إسم')).toBe(normaliseForMatching('اسم'));
    expect(normaliseForMatching('علي')).toBe(normaliseForMatching('على'));
  });

  it('removes the tatweel elongation character', () => {
    expect(normaliseForMatching('كـلـمـة')).toBe(normaliseForMatching('كلمة'));
  });

  it('ignores punctuation and spacing', () => {
    expect(normaliseForMatching('b.a.d w.o.r.d')).toBe('badword');
  });

  it('collapses a character repeated three or more times', () => {
    expect(normaliseForMatching('baaaad')).toBe('bad');
  });

  it('leaves a genuine double letter alone', () => {
    // Plenty of ordinary words have one, and collapsing it would make the list match things
    // it should not.
    expect(normaliseForMatching('football')).toBe('football');
  });
});

describe('screening a post', () => {
  it('publishes something clean', () => {
    expect(screen('What a goal', words(['badword', 'block']))).toEqual({ outcome: 'publish' });
  });

  it('refuses a blocked word', () => {
    expect(screen('this is a badword here', words(['badword', 'block']))).toEqual({
      outcome: 'refuse',
      matched: 'badword',
    });
  });

  it('flags rather than refusing for the milder list', () => {
    // Published, and reported for a person to look at. One list cannot do both jobs: forcing
    // the choice means either over-blocking or under-moderating.
    expect(screen('a rude word here', words(['rude', 'flag']))).toEqual({
      outcome: 'flag',
      matched: 'rude',
    });
  });

  it('refuses when a post trips both lists, whatever order they are in', () => {
    // Publishing because the milder word matched first would be an ordering bug with a
    // supporter's screen on the other end of it.
    const both = words(['rude', 'flag'], ['badword', 'block']);
    const reversed = words(['badword', 'block'], ['rude', 'flag']);

    expect(screen('rude badword', both).outcome).toBe('refuse');
    expect(screen('rude badword', reversed).outcome).toBe('refuse');
  });

  it('catches a word spelt with diacritics', () => {
    expect(screen('يا سَلام كَلِمَة سيئة', words(['كلمة', 'block'])).outcome).toBe('refuse');
  });

  it('catches a word spaced out to get past a filter', () => {
    expect(screen('b a d w o r d', words(['badword', 'block'])).outcome).toBe('refuse');
  });

  it('ignores an empty entry rather than matching everything', () => {
    // A blank row in the list would otherwise refuse every post in the club.
    expect(screen('anything at all', words(['', 'block'])).outcome).toBe('publish');
  });
});

describe('the duplicate fingerprint', () => {
  it('is the same for the same message', () => {
    expect(bodyFingerprint('Come on you reds')).toBe(bodyFingerprint('Come on you reds'));
  });

  it('survives the small edits somebody makes after a refusal', () => {
    // Changing a full stop or shouting louder is exactly what somebody spamming a match
    // thread does next.
    expect(bodyFingerprint('Come on you reds!!!')).toBe(bodyFingerprint('come on you reds'));
  });

  it('differs for a different message', () => {
    expect(bodyFingerprint('Come on you reds')).not.toBe(bodyFingerprint('What a goal'));
  });
});

describe('how often somebody may post', () => {
  const AT = (seconds: number) => new Date(Date.UTC(2026, 7, 1, 12, 0, 0) + seconds * 1000);

  it('allows the first post', () => {
    expect(checkRate([], AT(0))).toEqual({ allowed: true });
  });

  it('refuses two in the same breath', () => {
    const result = checkRate([AT(-5)], AT(0));

    expect(result.allowed).toBe(false);
    expect(result).toMatchObject({ reason: 'too_fast' });
  });

  it('allows one after the gap has passed', () => {
    expect(checkRate([AT(-25)], AT(0))).toEqual({ allowed: true });
  });

  it('refuses the sixteenth in an hour', () => {
    const recent = Array.from({ length: 15 }, (_, i) => AT(-60 * (i + 1)));

    expect(checkRate(recent, AT(0))).toMatchObject({ allowed: false, reason: 'too_many' });
  });

  it('lets the window slide', () => {
    // Fifteen posts, all more than an hour ago. The limit is a rolling window, not a daily
    // allowance somebody has spent.
    const recent = Array.from({ length: 15 }, (_, i) => AT(-3700 - i));

    expect(checkRate(recent, AT(0))).toEqual({ allowed: true });
  });

  it('says how long to wait, not just no', () => {
    // A rate limit with no number reads as a ban.
    const result = checkRate([AT(-5)], AT(0));

    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it('reports the moment the window actually frees up', () => {
    // The oldest post in the window is the one whose falling out makes room.
    const recent = [AT(-10), ...Array.from({ length: 14 }, (_, i) => AT(-3000 - i))];

    const result = checkRate(recent, AT(0), {
      minIntervalMs: 0,
      maxInWindow: 15,
      windowMs: 3600_000,
    });

    expect(result.allowed).toBe(false);
    // The oldest is 3013 seconds ago, so the window frees up in 3600 − 3013 = 587 seconds.
    if (!result.allowed) {
      expect(Math.round(result.retryAfterMs / 1000)).toBe(587);
    }
  });
});

describe('what the supporter is told', () => {
  it('rounds up rather than saying zero', () => {
    // "Wait 0 seconds" is not an instruction.
    expect(waitMessage(400)).toBe('Wait 1 seconds before posting again.');
  });

  it('switches to minutes when seconds would be silly', () => {
    expect(waitMessage(300_000)).toBe('Wait 5 minutes before posting again.');
  });

  it('says minute, singular, when it is one', () => {
    expect(waitMessage(45_000)).toBe('Wait 45 seconds before posting again.');
    // Exactly a minute reads as a minute, not as sixty seconds.
    expect(waitMessage(60_000)).toBe('Wait 1 minute before posting again.');
    expect(waitMessage(61_000)).toBe('Wait 2 minutes before posting again.');
  });
});
