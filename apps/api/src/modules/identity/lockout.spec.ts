import { describe, expect, it } from 'vitest';

import { effectiveFailureCount } from './auth.service';

/**
 * Whether a lockout is a rate or a permanent state.
 *
 * `failedLoginCount` was cleared only by a *successful* login, never by the lock expiring.
 * So an account that once reached the limit sat at the limit forever, one failed attempt
 * away from another fifteen-minute lock.
 *
 * That made a permanent lockout cost an attacker **one request every fifteen minutes** —
 * ninety-six a day, comfortably under any rate limit — while the owner was refused even with
 * the correct password. Verified against the running stack: count 10, lock expired, one
 * wrong attempt → count 11, locked again, correct password 401.
 *
 * It compounds with the missing password reset (§ Needs you 6): an account locked this way
 * has no recovery route anywhere in the system.
 */
const now = new Date('2026-07-29T21:00:00.000Z');
const ago = (ms: number) => new Date(now.getTime() - ms);
const ahead = (ms: number) => new Date(now.getTime() + ms);

describe('effectiveFailureCount', () => {
  it('keeps counting while no lock has been served', () => {
    expect(effectiveFailureCount(4, null, now)).toBe(4);
  });

  it('resets once a lock has expired', () => {
    // The fix. Nine more attempts for the owner; ten more needed by an attacker.
    expect(effectiveFailureCount(10, ago(1000), now)).toBe(0);
  });

  it('does not reset while the lock is still running', () => {
    // Resetting mid-lock would hand the attacker the lock budget back early.
    expect(effectiveFailureCount(10, ahead(60_000), now)).toBe(10);
  });

  it('treats a lock expiring exactly now as served', () => {
    expect(effectiveFailureCount(10, now, now)).toBe(0);
  });

  it('resets a partial count too, not only one at the limit', () => {
    // A served lock settles the whole debt. Carrying part of it forward is the same bug
    // with a smaller number.
    expect(effectiveFailureCount(3, ago(1), now)).toBe(0);
  });
});
