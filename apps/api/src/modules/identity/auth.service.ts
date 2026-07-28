import { Injectable, Logger } from '@nestjs/common';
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

  /** Verification links expire, so an old inbox is not a permanent foothold. */
  private static readonly VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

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

  private async registerInternal(dto: RegisterDto, context: SessionContext): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (existing) {
      // Equalise timing against the hash the other branch computes, then stop. The real
      // signal goes to the genuine owner by email: "someone tried to register with your
      // address", which is useful to them and invisible to the attacker.
      await this.passwords.burnTiming();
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

    const passwordHash = await this.passwords.hash(dto.password);
    const userId = uuidv7();

    const fanRole = await this.prisma.role.findUnique({
      where: { key: DEFAULT_USER_ROLE },
      select: { id: true },
    });
    if (!fanRole) {
      // Seed data missing is a deployment fault, not a user error.
      throw new Error(
        `Default role "${DEFAULT_USER_ROLE}" is not seeded. Run: npm run db:seed -w @sakhnin/api`,
      );
    }

    // Hashed like a refresh token: a database leak must not yield a working link.
    const verificationToken = randomBytes(32).toString('base64url');
    const verificationHash = createHash('sha256').update(verificationToken).digest('hex');

    await this.prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          id: userId,
          email: dto.email,
          passwordHash,
          emailVerificationTokenHash: verificationHash,
          emailVerificationExpiresAt: new Date(
            Date.now() + AuthService.VERIFICATION_TTL_MS,
          ),
          preferredLocale: dto.locale ?? 'ar',
          profile: {
            create: {
              id: uuidv7(),
              ...(dto.displayName ? { displayName: dto.displayName } : {}),
            },
          },
          notificationPreferences: { create: { id: uuidv7() } },
          roles: { create: { roleId: fanRole.id } },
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
      await this.registerFailedAttempt(user.id, user.failedLoginCount, context);
      throw genericFailure;
    }

    if (user.status !== 'active' || user.deletedAt) {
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
    const data: { failedLoginCount: number; lockedUntil: null; lastLoginAt: Date; passwordHash?: string } =
      { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() };

    if (this.passwords.needsRehash(user.passwordHash)) {
      data.passwordHash = await this.passwords.hash(dto.password);
    }

    await this.prisma.user.update({ where: { id: user.id }, data });

    return this.tokens.issueForLogin(user.id, context);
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
        ...(shouldLock
          ? { lockedUntil: new Date(Date.now() + AuthService.LOCK_DURATION_MS) }
          : {}),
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
