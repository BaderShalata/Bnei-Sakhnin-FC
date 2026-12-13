import { describe, expect, it } from 'vitest';

import {
  DEFAULT_RULES,
  parseRules,
  parseScoreline,
  scorePrediction,
} from './prediction-scoring';

/**
 * Scoring is a pure function of the answer, the truth, and a rule set — which is the whole
 * mechanism behind the phase's hardest acceptance criterion. "Editing a future round's
 * rules does not change any already-scored historical round" holds because scoring cannot
 * reach the current rules; it is handed the ones the round was judged under.
 */
const s = (home: number, away: number) => ({ home, away });

describe('scorePrediction', () => {
  it('pays the exact score', () => {
    expect(scorePrediction(s(2, 1), s(2, 1), DEFAULT_RULES)).toBe(5);
  });

  it('pays the right winner with the wrong scoreline', () => {
    expect(scorePrediction(s(3, 1), s(2, 1), DEFAULT_RULES)).toBe(2);
  });

  it('pays a right draw', () => {
    expect(scorePrediction(s(2, 2), s(1, 1), DEFAULT_RULES)).toBe(2);
  });

  it('pays goal difference only when the winner is wrong', () => {
    // Predicted a 1-goal away win, it was a 1-goal home win.
    expect(scorePrediction(s(1, 2), s(2, 1), DEFAULT_RULES)).toBe(1);
  });

  it('does not stack the bands', () => {
    // An exact score is also a correct winner and also the right goal difference. Paying
    // all three would make it worth 8 when the rules say 5.
    expect(scorePrediction(s(2, 1), s(2, 1), DEFAULT_RULES)).toBe(DEFAULT_RULES.exactScore);
  });

  it('pays nothing for a miss', () => {
    expect(scorePrediction(s(0, 3), s(2, 1), DEFAULT_RULES)).toBe(0);
  });

  it('uses the rules it is given, not the defaults', () => {
    // The criterion, stated directly: the same answer scores differently under a different
    // snapshot, and nothing about the function knows which snapshot is current.
    const old = { exactScore: 10, correctWinner: 4, goalDifference: 2 };
    expect(scorePrediction(s(2, 1), s(2, 1), old)).toBe(10);
    expect(scorePrediction(s(2, 1), s(2, 1), DEFAULT_RULES)).toBe(5);
  });
});

describe('parseRules', () => {
  it('reads a stored snapshot', () => {
    expect(parseRules({ exactScore: 9, correctWinner: 3, goalDifference: 1 })).toEqual({
      exactScore: 9,
      correctWinner: 3,
      goalDifference: 1,
    });
  });

  it('defaults per field, not wholesale', () => {
    // A snapshot written before a band existed must keep the bands it did record. Falling
    // back to the whole current set would rescore an old round under today's numbers,
    // which is exactly what the snapshot exists to prevent.
    expect(parseRules({ exactScore: 9 })).toEqual({
      exactScore: 9,
      correctWinner: DEFAULT_RULES.correctWinner,
      goalDifference: DEFAULT_RULES.goalDifference,
    });
  });

  it('refuses nonsense rather than trusting it', () => {
    expect(parseRules({ exactScore: -5, correctWinner: 'lots' })).toEqual(DEFAULT_RULES);
    expect(parseRules(null)).toEqual(DEFAULT_RULES);
  });
});

describe('parseScoreline', () => {
  it('accepts a plain scoreline', () => {
    expect(parseScoreline({ home: 2, away: 1 })).toEqual({ home: 2, away: 1 });
  });

  it('rejects what is not one', () => {
    for (const bad of [
      { home: -1, away: 0 },
      { home: 1.5, away: 0 },
      { home: 100, away: 0 },
      { home: '2', away: 1 },
      { away: 1 },
      null,
      undefined,
    ]) {
      expect(parseScoreline(bad)).toBeNull();
    }
  });
});
