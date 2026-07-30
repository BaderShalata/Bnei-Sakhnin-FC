import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';

/**
 * Feature flags.
 *
 * `feature_flags` has existed since Phase 1 with nothing reading it. This is the reader, and
 * the first thing that genuinely needs one is the community: the plan says "do not launch
 * without named moderators and a rota — flag stays off until staffed", which is only a real
 * constraint if there is something to keep off.
 *
 * Two rules:
 *
 * - **A missing flag is off.** Not on, and not an error. A feature nobody has configured is a
 *   feature nobody has decided to launch, and defaulting to on means a deployment to a fresh
 *   environment switches on everything at once.
 * - **The kill switch beats everything**, including `isEnabled`. It exists to be reached for
 *   during an incident by somebody who should not have to reason about the other columns.
 */
@Injectable()
export class FeatureFlagService {
  private readonly logger = new Logger(FeatureFlagService.name);

  /**
   * A short cache, because this is read on every request to a flagged endpoint.
   *
   * Five seconds, deliberately short: the flag is a kill switch, and a switch that takes a
   * minute to take effect is not one anybody trusts during an incident.
   */
  private readonly cache = new Map<string, { value: boolean; until: number }>();
  private static readonly TTL_MS = 5_000;

  constructor(private readonly prisma: PrismaService) {}

  async isEnabled(key: string, now = Date.now()): Promise<boolean> {
    const cached = this.cache.get(key);
    if (cached && cached.until > now) return cached.value;

    let value = false;
    try {
      const flag = await this.prisma.featureFlag.findUnique({
        where: { key },
        select: { isEnabled: true, killSwitch: true },
      });
      value = flag ? flag.isEnabled && !flag.killSwitch : false;
    } catch (error) {
      // The database being unreachable must not switch a feature on. Off is the safe
      // direction for every flag this project has: each one guards something not yet proven.
      this.logger.error({ key, error }, 'Could not read feature flag — treating as off');
      return false;
    }

    this.cache.set(key, { value, until: now + FeatureFlagService.TTL_MS });
    return value;
  }

  /** Called after an administrator changes a flag, so the change is not up to five seconds late. */
  invalidate(key: string): void {
    this.cache.delete(key);
  }
}

/** The flags this codebase actually reads. Listed so a typo is a compile error, not a silent off. */
export const FLAGS = {
  COMMUNITY: 'community.enabled',
  /** Supporter posting, separately from reading. Lets the club open a read-only feed first. */
  COMMUNITY_POSTING: 'community.posting',
} as const;
