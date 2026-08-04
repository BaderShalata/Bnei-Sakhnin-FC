import type { Prisma } from '@prisma/client';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { loadEnv } from '@/config/env';
import { AppError } from '@/shared/errors/error-codes';

export interface AccessTokenClaims {
  sub: string;
  sid: string; // session id — lets a single session be revoked without touching others
  typ: 'access';
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface SessionContext {
  deviceId?: string;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Access and refresh tokens.
 *
 * Two deliberate choices:
 *
 * 1. **Refresh tokens are opaque random strings, not JWTs.** They are stored only as a
 *    SHA-256 hash, so a database leak yields no usable sessions. A JWT refresh token
 *    cannot be revoked before it expires, which defeats the point of having one.
 *
 * 2. **Rotation with reuse detection.** Every refresh issues a new token and revokes the
 *    old one. All tokens descended from one login share a `tokenFamilyId`. Presenting an
 *    already-rotated token means either a stolen token is being replayed or the legitimate
 *    client raced itself — and since we cannot tell which, the safe response is to revoke
 *    the entire family and force a fresh login (threat T-24).
 *
 * The access token carries no permissions. Embedding them would mean a revoked role stays
 * effective until the token expires; instead the guard resolves permissions per request
 * from a short-lived cache that role changes invalidate explicitly.
 */
@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly env = loadEnv();

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /** SHA-256, not Argon2: refresh tokens are 256 bits of entropy already, so there is
   *  nothing to brute-force, and this runs on every authenticated refresh. */
  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private accessTokenTtlSeconds(): number {
    const ttl = this.env.JWT_ACCESS_TTL;
    const match = /^(\d+)([smhd])$/.exec(ttl);
    if (!match) return 900;
    const value = Number(match[1]);
    const unit = match[2];
    const multiplier = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
    return value * multiplier;
  }

  /** Issues a brand-new session — i.e. a fresh login, starting a new token family. */
  async issueForLogin(userId: string, context: SessionContext = {}): Promise<TokenPair> {
    return this.issue(userId, uuidv7(), context);
  }

  private async issue(
    userId: string,
    tokenFamilyId: string,
    context: SessionContext,
  ): Promise<TokenPair> {
    const sessionId = uuidv7();
    const refreshToken = randomBytes(32).toString('base64url');

    const expiresAt = new Date(
      Date.now() + this.env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.prisma.userSession.create({
      data: {
        id: sessionId,
        userId,
        tokenFamilyId,
        refreshTokenHash: this.hashRefreshToken(refreshToken),
        expiresAt,
        ...(context.deviceId ? { deviceId: context.deviceId } : {}),
        ...(context.ipAddress ? { ipAddress: context.ipAddress } : {}),
        ...(context.userAgent ? { userAgent: context.userAgent } : {}),
      },
    });

    const claims: AccessTokenClaims = { sub: userId, sid: sessionId, typ: 'access' };
    // Signed with the same number `expiresIn` reports, so the token's real lifetime and
    // the lifetime the client is told cannot disagree. (Also what @nestjs/jwt 11 wants:
    // its `expiresIn` is typed against the `ms` package's literals, not plain string.)
    const accessToken = await this.jwt.signAsync(claims, {
      secret: this.env.JWT_SECRET,
      expiresIn: this.accessTokenTtlSeconds(),
    });

    return { accessToken, refreshToken, expiresIn: this.accessTokenTtlSeconds() };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    try {
      const claims = await this.jwt.verifyAsync<AccessTokenClaims>(token, {
        secret: this.env.JWT_SECRET,
      });
      // A refresh token must never be accepted where an access token is expected.
      if (claims.typ !== 'access') throw new Error('wrong token type');
      return claims;
    } catch {
      throw AppError.unauthenticated('Invalid or expired access token');
    }
  }

  /**
   * Rotate a refresh token.
   *
   * Returns a new pair on success. On detected reuse, revokes the whole family and throws.
   */
  async rotate(refreshToken: string, context: SessionContext = {}): Promise<TokenPair> {
    const hash = this.hashRefreshToken(refreshToken);

    const session = await this.prisma.userSession.findUnique({
      where: { refreshTokenHash: hash },
      select: {
        id: true,
        userId: true,
        tokenFamilyId: true,
        revokedAt: true,
        expiresAt: true,
        user: { select: { status: true, deletedAt: true } },
      },
    });

    if (!session) {
      throw AppError.unauthenticated('Invalid refresh token');
    }

    // Reuse detected: this token was already rotated away. Assume compromise.
    if (session.revokedAt) {
      this.logger.warn(
        { userId: session.userId, tokenFamilyId: session.tokenFamilyId },
        'Refresh token reuse detected — revoking token family',
      );
      await this.revokeFamily(session.tokenFamilyId, 'reuse_detected');
      throw AppError.unauthenticated(
        'This session has been revoked for security reasons. Please sign in again.',
      );
    }

    if (session.expiresAt <= new Date()) {
      throw AppError.unauthenticated('Refresh token expired');
    }

    if (session.user.status !== 'active' || session.user.deletedAt) {
      await this.revokeFamily(session.tokenFamilyId, 'user_inactive');
      throw AppError.unauthenticated('Account is not active');
    }

    // Revoke the presented token and issue its successor inside one transaction, so a
    // crash between the two cannot leave a session that is neither usable nor revoked.
    const pair = await this.prisma.$transaction(async (tx) => {
      await tx.userSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date(), revokedReason: 'rotated' },
      });
      return this.issue(session.userId, session.tokenFamilyId, context);
    });

    return pair;
  }

  async revokeSession(sessionId: string, reason: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  async revokeFamily(tokenFamilyId: string, reason: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { tokenFamilyId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  /**
   * Sign out everywhere — used on password change and by the user's own request.
   *
   * Takes an optional transaction client so a password reset can revoke inside the same
   * transaction that changes the password. Doing it afterwards leaves a window in which the
   * password is new and the attacker's session is still live, which is the one window the
   * whole feature exists to close.
   */
  async revokeAllForUser(
    userId: string,
    reason: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    const result = await tx.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return result.count;
  }

  /** Confirms the session behind an access token is still live. */
  async isSessionActive(sessionId: string): Promise<boolean> {
    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
      select: { revokedAt: true, expiresAt: true },
    });
    return !!session && !session.revokedAt && session.expiresAt > new Date();
  }
}
