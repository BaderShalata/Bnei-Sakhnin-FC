import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, UserStatus } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { loadEnv } from '@/config/env';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { DEFAULT_USER_ROLE } from '@/shared/authz/permissions';
import { OutboxService, OUTBOX_TOPICS } from '@/shared/outbox/outbox.service';
import { PasswordService } from './password.service';
import { TokenService, type SessionContext, type TokenPair } from './token.service';
import type { LoginDto, RegisterDto } from './dto/auth.dto';

/** Verification links expire, so an old inbox is not a permanent foothold. */
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * How many failures count against this account right now.
 *
 * The counter was cleared only by a *successful* login, never by the lock expiring. So an
 * account that had once reached the limit sat at the limit forever, one failed attempt away
 * from another lock — and that made a permanent lockout cost an attacker one request every
 * fifteen minutes. Ninety-six a day, comfortably under any rate limit, and the owner could
 * never get in because the correct password is refused while locked.
 *
 * Verified against the running stack: count 10, lock expired, one wrong attempt → count 11
 * and locked again, and the real password then returned 401.
 *
 * A served lock settles the debt. After it expires the account starts again from zero, which
 * is what makes the limit a *rate* rather than a permanent state, and it means an attacker
 * needs ten failures per window instead of one while the owner gets nine attempts to sign in.
 */
export function effectiveFailureCount(
  failedLoginCount: number,
  lockedUntil: Date | null,
  now: Date,
): number {
  if (lockedUntil && lockedUntil <= now) return 0;
  return failedLoginCount;
}

/**
 * A fresh verification link.
 *
 * One function rather than two copies, because there are now two places that issue one —
 * registering, and asking again for an address that was never verified. Two copies of "make
 * a token, hash it, set an expiry" is exactly the pair that drifts, and the way it drifts is
 * that one of them stops hashing.
 *
 * Hashed like a refresh token: a database leak must not yield a working link.
 */
function newVerification(): { token: string; hash: string; expiresAt: Date } {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    hash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
  };
}

/**
 * Whether an account may be signed in to at all, whatever proved who is asking.
 *
 * Password login and social sign-in both ask this one question. A status refused by one of
 * them and not the other would be a suspension that "Continue with Google" walks straight
 * past.
 */
export function canSignIn(account: { status: UserStatus; deletedAt: Date | null }): boolean {
  return account.status === 'active' && !account.deletedAt;
}

/**
 * The rows every new supporter account starts with, however it signed up: a profile,
 * notification preferences at their defaults, and the default supporter role.
 *
 * Shared by registration and social sign-in so the two ways in cannot drift apart. An account
 * made by "Continue with Apple" without notification preferences, or without the supporter
 * role, would look fine until the first screen that read the missing row.
 */
export async function newSupporterRows(prisma: PrismaService, displayName?: string) {
  const fanRole = await prisma.role.findUnique({
    where: { key: DEFAULT_USER_ROLE },
    select: { id: true },
  });
  if (!fanRole) {
    // Seed data missing is a deployment fault, not a user error.
    throw new Error(
      `Default role "${DEFAULT_USER_ROLE}" is not seeded. Run: npm run db:seed -w @sakhnin/api`,
    );
  }
  return {
    profile: { create: { id: uuidv7(), ...(displayName ? { displayName } : {}) } },
    notificationPreferences: { create: { id: uuidv7() } },
    roles: { create: { roleId: fanRole.id } },
  };
}

/**
 * Registration, login, and sign-out.
 *
 * Two properties matter more than anything else here, and both are easy to lose in a
 * later refactor:
 *
 * 1. **Registration and login never reveal whether an account exists.** Same response,
 *    same status, same timing. See `login` and `register` for the specifics.
 * 2. **Failed logins are counted and lock the account**, so an online guessing attack is
 *    bounded regardless of rate limiting at the edge.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  /** Attempts before lock-out, and how long the lock lasts. */
  private static readonly MAX_FAILED_ATTEMPTS = 10;
  private static readonly LOCK_DURATION_MS = 15 * 60 * 1000;

  /**
   * Every registration response is held to this floor, so the create and already-exists
   * paths are indistinguishable in time. Comfortably above the ~63ms the slower path
   * measured, with headroom for a loaded database.
   */
  private static readonly REGISTER_FLOOR_MS = 250;

  private readonly env = loadEnv();

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  /**
   * Register with email and password.
   *
   * **Returns nothing, ever** — no tokens, and an identical response whether the address
   * was free or already taken. This is what makes registration enumeration-safe (threat
   * T-02), and it only works if the two paths are indistinguishable in *every* respect:
   * status code, body, and timing.
   *
   * An earlier version of this method returned tokens for a new account and a distinct
   * "pending" body for an existing one. That defeated the entire purpose: the caller could
   * simply look at which shape came back. Returning a session here is also wrong on its
   * own terms — it authenticates someone for an address they have not yet proven they own.
   *
   * The session is issued by `verifyEmail`, against a token that only reaches the real
   * owner's inbox.
   */
  async register(dto: RegisterDto, context: SessionContext = {}): Promise<void> {
    // Equal bodies and equal status codes are not sufficient. Measured on this machine,
    // creating an account took ~63ms while the already-exists path took ~28ms — a stable
    // 36ms gap, because only the first path writes to the database. That gap alone
    // answers "is this address registered?".
    //
    // Burning a matching amount of dummy work is fragile: the right amount depends on the
    // machine, the connection pool, and the query plan. Holding every response to a fixed
    // floor is machine-independent and cannot drift. `finally` covers the throwing path
    // too, since an exception that returns early would leak the same signal.
    const startedAt = Date.now();
    try {
      await this.registerInternal(dto, context);
    } finally {
      await AuthService.padTo(startedAt, AuthService.REGISTER_FLOOR_MS);
    }
  }

  private static async padTo(startedAt: number, floorMs: number): Promise<void> {
    const remaining = floorMs - (Date.now() - startedAt);
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
  }

  /**
   * Replace an unverified account's link with a fresh one, and send it.
   *
   * The old token stops working, which is the point: a supporter who asks again wants the
   * newest link to be the one that works, and leaving the previous one alive would widen
   * the window on a token that may be sitting in an inbox someone else can read.
   *
   * Enqueued inside the transaction like the registration path, so a rolled-back update
   * sends nothing — a link that does not match the stored hash is worse than no link.
   */
  private async issueVerification(userId: string, dto: RegisterDto): Promise<void> {
    const { token, hash, expiresAt } = newVerification();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { emailVerificationTokenHash: hash, emailVerificationExpiresAt: expiresAt },
      });
      await this.outbox.enqueue(
        OUTBOX_TOPICS.EMAIL_VERIFICATION,
        { to: dto.email, locale: dto.locale ?? 'ar', token },
        tx,
      );
    });
  }

  private async registerInternal(dto: RegisterDto, context: SessionContext): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, emailVerifiedAt: true },
    });

    if (existing) {
      // Equalise timing against the hash the other branch computes. The outer floor pads
      // every path to the same duration regardless, but this keeps the branches close
      // enough that the floor is never the only thing doing the work.
      await this.passwords.burnTiming();

      if (existing.emailVerifiedAt) {
        // A real account. The signal goes to the genuine owner by email — "someone tried
        // to register with your address" — which is useful to them and invisible to the
        // attacker.
        await this.prisma.$transaction(async (tx) => {
          await this.outbox.enqueue(
            OUTBOX_TOPICS.EMAIL_DUPLICATE_REGISTRATION,
            { to: dto.email, locale: dto.locale ?? 'ar' },
            tx,
          );
        });
        this.logger.warn(
          { userId: existing.id },
          'Registration attempted for an existing address',
        );
        return;
      }

      // Registered but never verified, so this is almost always the same person trying
      // again because the first link never arrived or has expired. Before this, they were
      // in a dead end with no way out at all: the address is taken so registering again
      // did nothing, login refuses an unverified account, there is no resend endpoint and
      // no password reset. A 24-hour link that goes astray meant the account could never
      // be used, and the API answered every attempt with "verification_sent".
      //
      // Issuing a fresh link here gives no attacker anything — the link goes to the
      // address, not to whoever asked. The response is unchanged, so this stays
      // enumeration-safe.
      //
      // The password is deliberately **not** updated. Accepting a new one here would let
      // anyone overwrite the credentials of an unverified account and wait for the real
      // owner to click the link, handing over an account they had already created. Which
      // does mean someone who has both lost the email and forgotten the password is still
      // stuck — there is no password reset flow in this API at all. That gap is real and
      // recorded; it is a larger piece of work than this.
      await this.issueVerification(existing.id, dto);
      this.logger.log(
        { userId: existing.id },
        'Re-issued a verification link for an unverified address',
      );
      return;
    }

    const passwordHash = await this.passwords.hash(dto.password);
    const userId = uuidv7();
    const supporter = await newSupporterRows(this.prisma, dto.displayName);

    const { token: verificationToken, hash: verificationHash, expiresAt } = newVerification();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          id: userId,
          email: dto.email,
          passwordHash,
          emailVerificationTokenHash: verificationHash,
          emailVerificationExpiresAt: expiresAt,
          preferredLocale: dto.locale ?? 'ar',
          ...supporter,
        },
      });

      await this.audit.record(
        {
          action: 'user.registered',
          entityType: 'user',
          entityId: userId,
          actorUserId: userId,
          ...(context.ipAddress ? { actorIp: context.ipAddress } : {}),
        },
        tx,
      );

      // Inside the transaction, deliberately. If the user row rolls back, so does the
      // email — nobody receives a verification link for an account that does not exist.
      await this.outbox.enqueue(
        OUTBOX_TOPICS.EMAIL_VERIFICATION,
        { to: dto.email, locale: dto.locale ?? 'ar', token: verificationToken },
        tx,
      );
    });
  }

  /**
   * Complete registration by proving control of the address.
   *
   * This is where the first session is issued. The token is single-use: it is cleared in
   * the same update that marks the address verified, so a replayed link fails.
   */
  async verifyEmail(token: string, context: SessionContext = {}): Promise<TokenPair> {
    const hash = createHash('sha256').update(token).digest('hex');

    const user = await this.prisma.user.findUnique({
      where: { emailVerificationTokenHash: hash },
      select: { id: true, emailVerificationExpiresAt: true, status: true, deletedAt: true },
    });

    if (
      !user ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt <= new Date() ||
      user.status !== 'active' ||
      user.deletedAt
    ) {
      throw AppError.validation('This verification link is invalid or has expired');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          emailVerifiedAt: new Date(),
          emailVerificationTokenHash: null,
          emailVerificationExpiresAt: null,
        },
      });
      await this.audit.record(
        {
          action: 'user.email_verified',
          entityType: 'user',
          entityId: user.id,
          actorUserId: user.id,
          ...(context.ipAddress ? { actorIp: context.ipAddress } : {}),
        },
        tx,
      );
    });

    return this.tokens.issueForLogin(user.id, context);
  }

  /**
   * Log in with email and password.
   *
   * Every failure path returns the identical error. An attacker learns nothing about
   * whether the address is registered, whether the account is locked, or whether it is
   * suspended — only that this attempt did not work.
   */
  async login(dto: LoginDto, context: SessionContext = {}): Promise<TokenPair> {
    const genericFailure = AppError.unauthenticated('Invalid email or password');

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        passwordHash: true,
        status: true,
        deletedAt: true,
        emailVerifiedAt: true,
        failedLoginCount: true,
        lockedUntil: true,
      },
    });

    if (!user || !user.passwordHash) {
      // No account, or a social-only account with no password. Burn the same time a real
      // verification would take, then fail identically.
      await this.passwords.burnTiming();
      throw genericFailure;
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.passwords.burnTiming();
      throw genericFailure;
    }

    const valid = await this.passwords.verify(user.passwordHash, dto.password);

    if (!valid) {
      // A lock that has already been served resets the budget — see effectiveFailureCount.
      await this.registerFailedAttempt(
        user.id,
        effectiveFailureCount(user.failedLoginCount, user.lockedUntil, new Date()),
        context,
      );
      throw genericFailure;
    }

    if (!canSignIn(user)) {
      throw genericFailure;
    }

    // An unverified address cannot sign in. This is not merely policy: without it,
    // registering an address and then attempting to log in would reveal whether that
    // address was already taken, reopening the enumeration hole that `register` closes.
    if (!user.emailVerifiedAt) {
      throw genericFailure;
    }

    // Successful login: clear the failure counter, and transparently upgrade the hash if
    // our cost parameters have risen since it was created.
    const credential: {
      failedLoginCount: number;
      lockedUntil: null;
      passwordHash?: string;
    } = { failedLoginCount: 0, lockedUntil: null };

    if (this.passwords.needsRehash(user.passwordHash)) {
      credential.passwordHash = await this.passwords.hash(dto.password);
    }

    return this.completeSignIn(user.id, context, credential);
  }

  /**
   * The last step of every successful sign-in, whatever proved who is signing in.
   *
   * Password login and social sign-in both end here, so a sign-in is recorded and a session
   * opened the same way whichever button was pressed: `lastLoginAt` stamped, and a new token
   * family from `issueForLogin` carrying the caller's device context. Nothing else is emitted
   * — login writes no audit entry and no outbox message for a routine sign-in, and a second
   * way in that did would leave the two disagreeing about what a sign-in is.
   *
   * `credential` is whatever the proving step wants written in the same update. Login clears
   * its failure counter and may upgrade the hash. Social sign-in passes nothing: the lockout
   * bounds guesses at the password, and a Google or Apple sign-in is not one, so it neither
   * counts against the lock nor lifts it.
   */
  async completeSignIn(
    userId: string,
    context: SessionContext,
    credential: Prisma.UserUpdateInput = {},
  ): Promise<TokenPair> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { ...credential, lastLoginAt: new Date() },
    });

    return this.tokens.issueForLogin(userId, context);
  }

  private async registerFailedAttempt(
    userId: string,
    currentCount: number,
    context: SessionContext,
  ): Promise<void> {
    const next = currentCount + 1;
    const shouldLock = next >= AuthService.MAX_FAILED_ATTEMPTS;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: next,
        // Either a new lock, or explicitly none. Leaving an expired `lockedUntil` in place
        // looks harmless — the check at the top of `login` only honours a future value —
        // but `effectiveFailureCount` reads it too, so a stale one would reset the count on
        // *every* failure and the account could never lock again. Clearing it is what keeps
        // "a served lock resets the budget" from becoming "there is no budget".
        lockedUntil: shouldLock ? new Date(Date.now() + AuthService.LOCK_DURATION_MS) : null,
      },
    });

    if (shouldLock) {
      this.logger.warn({ userId }, 'Account locked after repeated failed logins');
      await this.audit.record({
        action: 'user.locked',
        entityType: 'user',
        entityId: userId,
        ...(context.ipAddress ? { actorIp: context.ipAddress } : {}),
        reason: `${next} consecutive failed login attempts`,
      });
    }
  }

  async refresh(refreshToken: string, context: SessionContext = {}): Promise<TokenPair> {
    return this.tokens.rotate(refreshToken, context);
  }

  async logout(sessionId: string): Promise<void> {
    await this.tokens.revokeSession(sessionId, 'user_logout');
  }

  /**
   * The profile fields `/auth/me` returns alongside the token's own claims. Read from the
   * database rather than baked into the token, so a changed display name shows up on the
   * next call instead of at the next sign-in.
   */
  async profileOf(userId: string): Promise<{ email: string; displayName: string | null }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, profile: { select: { displayName: true } } },
    });
    // The guard already authenticated this id; a missing row means the account was
    // deleted mid-session and the session should not outlive it. A null email cannot
    // reach here either: registration is email-only today, and an account that somehow
    // lost its address should fail loudly rather than greet the supporter with "null".
    if (!user?.email) throw AppError.unauthenticated();
    return { email: user.email, displayName: user.profile?.displayName ?? null };
  }

  async logoutEverywhere(userId: string): Promise<number> {
    const count = await this.tokens.revokeAllForUser(userId, 'user_logout_all');
    await this.audit.record({
      action: 'user.logout_all',
      entityType: 'user',
      entityId: userId,
      actorUserId: userId,
      reason: `${count} session(s) revoked`,
    });
    return count;
  }
}
