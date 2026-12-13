/**
 * Scoring, as a pure function of an answer, the truth, and a rule set.
 *
 * Separated from the service deliberately. The acceptance criterion for this phase is that
 * "editing a future round's rules does not change any already-scored historical round", and
 * that only holds if scoring takes the rules as an *argument* rather than reading whatever
 * is current. A function that cannot reach global state cannot be affected by a later edit.
 */

export interface PredictionRuleSet {
  /** Both numbers right. */
  exactScore: number;
  /** Right team won, or rightly a draw, but the wrong scoreline. */
  correctWinner: number;
  /**
   * Wrong winner, but the *margin* was right — a 1-goal win predicted for the other side.
   * Deliberately the smallest award.
   *
   * Magnitude, not the signed difference. Once the winner is known to be wrong the signed
   * differences are a positive and a negative and can never be equal, so a signed
   * comparison here makes this band unreachable. It was, until a test asked for the case.
   */
  goalDifference: number;
}

export const DEFAULT_RULES: PredictionRuleSet = {
  exactScore: 5,
  correctWinner: 2,
  goalDifference: 1,
};

export interface Scoreline {
  home: number;
  away: number;
}

const outcome = (s: Scoreline): 'home' | 'away' | 'draw' =>
  s.home > s.away ? 'home' : s.home < s.away ? 'away' : 'draw';

/**
 * Points for one answer.
 *
 * The bands do not stack. An exact score is already a correct winner and already the right
 * goal difference, and paying all three would make it worth 8 rather than the 5 the rules
 * say. Highest matching band only.
 */
export function scorePrediction(
  answer: Scoreline,
  correct: Scoreline,
  rules: PredictionRuleSet,
): number {
  if (answer.home === correct.home && answer.away === correct.away) {
    return rules.exactScore;
  }
  if (outcome(answer) === outcome(correct)) {
    return rules.correctWinner;
  }
  // Only reached when the winner is wrong, so this is genuinely the consolation band rather
  // than a second helping for someone who already got the result right — and it compares
  // the margin, because the signed differences here are guaranteed to disagree in sign.
  if (Math.abs(answer.home - answer.away) === Math.abs(correct.home - correct.away)) {
    return rules.goalDifference;
  }
  return 0;
}

/**
 * Reads a rule set out of the JSON column.
 *
 * Falls back per-field rather than wholesale: a snapshot written by an older version may be
 * missing a band this code knows about, and defaulting the whole set would silently rescore
 * a round under today's numbers — the exact thing the snapshot exists to prevent.
 */
export function parseRules(raw: unknown): PredictionRuleSet {
  const r = (raw ?? {}) as Partial<Record<keyof PredictionRuleSet, unknown>>;
  const num = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;

  return {
    exactScore: num(r.exactScore, DEFAULT_RULES.exactScore),
    correctWinner: num(r.correctWinner, DEFAULT_RULES.correctWinner),
    goalDifference: num(r.goalDifference, DEFAULT_RULES.goalDifference),
  };
}

/** Whether an answer is a usable scoreline. Rejects negatives and absurd values. */
export function parseScoreline(raw: unknown): Scoreline | null {
  const a = (raw ?? {}) as { home?: unknown; away?: unknown };
  const ok = (v: unknown): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 99;
  return ok(a.home) && ok(a.away) ? { home: a.home, away: a.away } : null;
}
