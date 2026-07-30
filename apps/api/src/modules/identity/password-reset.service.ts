import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { OutboxService, OUTBOX_TOPICS } from '@/shared/outbox/outbox.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

/** One hour. Long enough to find the email, short enough that a forwarded one goes stale. */
export const RESET_TTL_MS = 60 * 60 * 1000;

/**
 * How long the request path must take, whatever the answer.
 *
 * The same floor registration uses, and for the same reason: the work done for a known address
 * (write a token, queue an email) and for an unknown one (nothing) differ by tens of
 * milliseconds, which is comfortably measurable over a few hundred requests. Without the floor
 * the endpoint is an account-enumeration oracle that returns the same body every time and
 * still tells you everything.
 */
export const REQUEST_FLOOR_MS = 250;

/** At most this many live requests per account per hour before the endpoint stops obliging. */
export const MAX_REQUESTS_PER_HOUR = 5;

/**
 * Password reset.
 *
 * This did not exist until now, and was listed as a launch blocker for exactly the reason it
 * sounds like: a supporter who forgot their password had no way back into their account, and
 * the club's only answer was to change it by hand.
 *
 * Four decisions, each of which is the kind that is hard to change later:
 *
 * 1. **A reset revokes every session.** Somebody resetting a password is usually somebody who
 *    thinks their account has been taken. Leaving the attacker's session alive is the one
 *    outcome that makes the whole feature pointless.
 * 2. **The request endpoint reveals nothing.** Same body, same status, same timing, whether or
 *    not the address exists — the same rule registration already follows.
 * 3. **A reset also verifies the address.** Somebody who can read the inbox has proved what
 *    the verification email asks them to prove, and making them do it twice is friction with
 *    no security in it.
 * 4. **The token is single use and hashed.** Set `usedAt` in the same transaction as the
 *    password change, so a replayed link cannot change it back.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Ask for a link.
   *
   * Always answers the same way. The only externally visible difference between a known and an
   * unknown address is that one produces an email, which the requester can only observe if
   * they can already read the inbox.
   */
  async request(email: string, ip: string | undefined, now = new Date()): Promise<void> {
    const startedAt = Date.now();

    try {
      await this.issue(email, ip, now);
    } catch (error) {
      // Swallowed on purpose. An error here — a database blip, a duplicate token — must not
      // become a different response for a known address than for an unknown one.
      this.logger.error({ error }, 'Password reset request failed internally');
    }

    await this.floor(startedAt);
  }

  private async issue(email: string, ip: string | undefined, now: Date): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, status: true, preferredLocale: true },
    });

    // Unknown address, or a suspended account. Neither gets a link, and neither says so.
    if (!user || user.status !== 'active') return;

    // Rate limited per account rather than per address, so somebody hammering the endpoint
    // for one supporter cannot fill their inbox. Counted over the window rather than by a
    // stored counter, because a counter needs resetting and a query does not.
    const recent = await this.prisma.passwordResetToken.count({
      where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - 3600_000) } },
    });
    if (recent >= MAX_REQUESTS_PER_HOUR) {
      this.logger.warn({ userId: user.id }, 'Password reset rate limit reached');
      return;
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');

    await this.prisma.$transaction(async (tx) => {
      // Any live token is spent first. Asking again invalidates the previous link, which is
      // what a supporter expects — and stops a stack of working links accumulating in an
      // inbox somebody else may later reach. `uq_password_reset_live` requires it anyway.
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });

      await tx.passwordResetToken.create({
        data: {
          id: uuidv7(),
          userId: user.id,
          tokenHash,
          expiresAt: new Date(now.getTime() + RESET_TTL_MS),
          ...(ip ? { requestedIp: ip } : {}),
        },
      });

      // In the same transaction as the token. A message sent after the commit can be lost in
      // the gap with no record that it was owed — the rule this outbox exists for.
      await this.outbox.enqueue(
        OUTBOX_TOPICS.PASSWORD_RESET,
        {
          to: email,
          locale: user.preferredLocale as 'ar' | 'he' | 'en',
          token,
        },
        tx,
      );
    });
  }

  /**
   * Use a link.
   *
   * Unlike the request path this one *does* say what went wrong, because at this point the
   * caller is holding a token: telling them it has expired is not an enumeration risk, and
   * refusing without a reason sends them round the loop to generate another dead link.
   */
  async reset(token: string, newPassword: string, now = new Date()): Promise<void> {
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { id: true, email: true, status: true, preferredLocale: true } },
      },
    });

    if (!record) throw AppError.validation('That reset link is not valid.');
    if (record.usedAt) throw AppError.validation('That reset link has already been used.');
    if (record.expiresAt <= now) {
      throw AppError.validation('That reset link has expired. Ask for another.');
    }
    if (record.user.status !== 'active') {
      throw AppError.validation('That reset link is not valid.');
    }

    // The same strength rules as registration. A reset is the one moment somebody chooses a
    // password under pressure, which is exactly when a weak one gets chosen.
    const passwordHash = await this.passwords.hash(newPassword);

    await this.prisma.$transaction(async (tx) => {
      // Single use, marked in the same transaction as the change. A replayed link cannot
      // change the password back.
      const spent = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (spent.count === 0) {
        // Two requests raced with the same link. The loser must not also reset.
        throw AppError.conflict('That reset link has already been used.');
      }

      await tx.user.update({
        where: { id: record.user.id },
        data: {
          passwordHash,
          // Somebody who can read the inbox has proved what the verification email asks them
          // to prove. Making them do it twice is friction with no security in it.
          emailVerifiedAt: record.user.email ? new Date(now) : null,
          // A reset is also the way out of a lockout. Leaving the counter set would mean a
          // supporter who has just proved control of the address still cannot sign in.
          failedLoginCount: 0,
          lockedUntil: null,
        },
      });

      // **Every session, including the one making this request.**
      //
      // Somebody resetting a password is usually somebody who thinks their account has been
      // taken. Leaving the attacker's session alive is the single outcome that makes the whole
      // feature pointless, and it is the default if nobody writes this line.
      await this.tokens.revokeAllForUser(record.user.id, 'password reset', tx);

      if (record.user.email) {
        // Told after the fact, on the address that was just used. If the reset was not theirs,
        // this is the message that lets them ring the club — and it is why the request path
        // records an IP.
        await this.outbox.enqueue(
          OUTBOX_TOPICS.PASSWORD_CHANGED,
          {
            to: record.user.email,
            locale: record.user.preferredLocale as 'ar' | 'he' | 'en',
          },
          tx,
        );
      }
    });

    await this.audit.record({
      action: 'auth.password_reset',
      entityType: 'user',
      entityId: record.user.id,
      actorUserId: record.user.id,
      afterState: { sessionsRevoked: true },
    });

    this.logger.log({ userId: record.user.id }, 'Password reset, all sessions revoked');
  }

  /**
   * Hold the response until the floor has passed.
   *
   * Extracted so the constant is one number rather than a literal repeated in a branch — and
   * so a test can assert the floor without measuring a real request.
   */
  private async floor(startedAt: number): Promise<void> {
    const elapsed = Date.now() - startedAt;
    if (elapsed < REQUEST_FLOOR_MS) {
      await new Promise((resolve) => setTimeout(resolve, REQUEST_FLOOR_MS - elapsed));
    }
  }

  /**
   * Constant-time comparison, for anywhere a caller-supplied token is compared to a stored
   * one outside a database lookup.
   *
   * The lookup itself is by hash and therefore already constant-ish, but this exists so that
   * a future caller reaching for `===` has something correct to reach for instead.
   */
  static tokensMatch(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  }
}
