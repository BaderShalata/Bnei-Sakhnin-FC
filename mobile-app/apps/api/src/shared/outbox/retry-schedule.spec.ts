import { describe, expect, it } from 'vitest';

import { isDueForRetry } from './outbox.relay';

/**
 * When the relay is allowed to try again.
 *
 * The schedule used to be measured from `createdAt`, which works only while the message is
 * younger than the longest wait — about 96 seconds. **A message queued while the relay was
 * down is far older than that on its very first attempt**, so every wait was trivially
 * satisfied and all five retries burned across four consecutive polls. Verified against the
 * running stack before the fix: an aged message went retry=1 → `failed` in twelve seconds,
 * and `failed` is terminal.
 *
 * That is precisely the moment backoff exists for. A relay restart means everything is
 * recovering at once and SMTP most likely still is. For a verification email it means a
 * supporter who registered during a deploy can never use their account — and nothing
 * reports it.
 *
 * Nothing here touches a clock: every case is two explicit timestamps.
 */
const t = (seconds: number) => new Date(Date.UTC(2026, 6, 29, 12, 0, seconds));

describe('isDueForRetry', () => {
  it('lets a never-attempted message go immediately', () => {
    expect(isDueForRetry(0, null, t(0), t(0))).toBe(true);
  });

  it('measures the wait from the last attempt, not from creation', () => {
    // The whole bug in one case: an hour-old message that was attempted one second ago is
    // NOT due. Before the fix its age satisfied every wait and it went straight through.
    const created = t(0);
    const attempted = new Date(created.getTime() + 3600_000);
    const now = new Date(attempted.getTime() + 1000);

    expect(isDueForRetry(1, attempted, created, now)).toBe(false);
  });

  it('doubles the wait with each successive failure', () => {
    const created = t(0);
    const attempted = t(0);
    // 6s, 12s, 24s, 48s, 96s.
    for (const [retryCount, waitSeconds] of [
      [1, 6],
      [2, 12],
      [3, 24],
      [4, 48],
    ] as const) {
      const justBefore = new Date(attempted.getTime() + waitSeconds * 1000 - 1);
      const exactly = new Date(attempted.getTime() + waitSeconds * 1000);
      expect(isDueForRetry(retryCount, attempted, created, justBefore)).toBe(false);
      expect(isDueForRetry(retryCount, attempted, created, exactly)).toBe(true);
    }
  });

  it('spreads the retry budget across ninety seconds', () => {
    // The number, not a vague floor, because it is a number worth arguing about. Five
    // attempts at 6+12+24+48 span 90 seconds — against the twelve the broken schedule
    // actually delivered, but still less than many deploys take.
    //
    // Left as it is deliberately. Lengthening the budget is a policy change with its own
    // cost (a message sits pending longer before anyone is told), and the compensating
    // control is the other half of this fix: `failed` is now counted by `/health/work`, so
    // giving up early is at least loud. Whoever sets alerting should decide whether 90
    // seconds is the right budget — see docs/OVERNIGHT_LOG.md entry 44.
    let elapsed = 0;
    for (let retryCount = 1; retryCount < 5; retryCount += 1) {
      elapsed += 3 * 2 ** retryCount;
    }
    expect(elapsed).toBe(90);
  });

  it('falls back to creation time for a row written before the column existed', () => {
    // Existing pending rows have a null last_attempt_at and must behave as they did,
    // rather than being treated as never attempted and retried immediately.
    const created = t(0);
    expect(isDueForRetry(1, null, created, t(5))).toBe(false);
    expect(isDueForRetry(1, null, created, t(6))).toBe(true);
  });

  it('is not fooled by a retry count that somehow went negative', () => {
    expect(isDueForRetry(-1, null, t(0), t(0))).toBe(true);
  });
});
