import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type UserStatus } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError, ErrorCode } from '@/shared/errors/error-codes';
import { AuthService, canSignIn, newSupporterRows } from './auth.service';
import { FirebaseIdTokenVerifier, type SocialIdentity } from './firebase-id-token';
import { TokenService, type SessionContext, type TokenPair } from './token.service';
import type { SocialSignInDto } from './dto/auth.dto';

type Locale = 'ar' | 'he' | 'en';

/** What resolution needs to know about a candidate account before it decides anything. */
const ACCOUNT = {
  id: true,
  status: true,
  deletedAt: true,
  emailVerifiedAt: true,
} as const satisfies Prisma.UserSelect;

interface Account {
  id: string;
  status: UserStatus;
  deletedAt: Date | null;
  emailVerifiedAt: Date | null;
}

/** The account row as the lock in `link` reads it. Raw SQL, so the columns keep their names. */
interface LockedAccount {
  status: UserStatus;
  deleted_at: Date | null;
  email_verified_at: Date | null;
  preferred_locale: string;
}

/** What taking an unverified account back cleared, for the audit entry. */
interface Takeover {
  sessionsRevoked: number;
  displayNameCleared: boolean;
  previousLocale: string;
}

/** How a sign-in reached an account it was not yet linked to. Recorded in the audit entry. */
type MatchedBy = 'firebase_uid' | 'verified_email';

/** How many times resolution may run before a conflict that keeps coming back is reported. */
const MAX_RESOLUTION_ATTEMPTS = 3;

/**
 * The SQLSTATEs with which Postgres rolls a transaction back so that another one can finish.
 * The transaction did nothing wrong, and running it again is the documented response.
 */
const ROLLED_BACK_FOR_ANOTHER = new Map([
  ['40P01', 'deadlock'],
  ['40001', 'serialization failure'],
]);

/**
 * Something resolution had decided on was gone by the time it acted on it: the account it
 * chose, or the identity a concurrent sign-in had linked. Thrown so resolution decides again
 * from what is there now.
 */
class LostRace extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LostRace';
  }
}

/**
 * Why resolution lost a race it can recover from by starting again, or null when it did not.
 *
 * Three kinds: a unique violation, when a concurrent sign-in created the same account or
 * identity first; a deadlock or serialization failure, when Postgres rolled this transaction
 * back to let another finish; and LostRace, thrown here when the ground moved under a decision.
 */
function lostRace(error: unknown): string | null {
  if (error instanceof LostRace) return error.message;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return 'unique violation';
    // Prisma's own code for "a write conflict or a deadlock; retry the transaction".
    if (error.code === 'P2034') return 'write conflict';
    if (error.code === 'P2010') {
      // A raw query that failed reports Postgres's SQLSTATE as it is.
      const sqlState = error.meta?.code;
      return typeof sqlState === 'string'
        ? (ROLLED_BACK_FOR_ANOTHER.get(sqlState) ?? null)
        : null;
    }
    return null;
  }
  if (error instanceof Prisma.PrismaClientUnknownRequestError) {
    // Read off Prisma 6.19 rather than its documentation: a deadlock inside an interactive
    // transaction arrives as an *unknown* request error, with no P2034 anywhere and the
    // SQLSTATE only in the message text.
    const sqlState = /\bcode: "(\w{5})"/.exec(error.message)?.[1];
    return sqlState ? (ROLLED_BACK_FOR_ANOTHER.get(sqlState) ?? null) : null;
  }
  return null;
}

/**
 * The refusal login gives a suspended or deleted account, under the same code, and made
 * before anything is written: an account being turned away must not quietly gain a Google
 * identity, or lose its password, on the way out.
 */
function admit(account: Account): Account {
  if (!canSignIn(account)) throw AppError.unauthenticated('This account cannot sign in.');
  return account;
}

/**
 * The identity row for a verified sign-in. The metadata says how Firebase saw it and holds
 * nothing personal — the address lives on the user, where it can be corrected or erased.
 */
function identityRow(identity: SocialIdentity) {
  return {
    id: uuidv7(),
    provider: identity.provider,
    providerUserId: identity.providerUserId,
    firebaseUid: identity.firebaseUid,
    providerMetadata: {
      signInProvider: identity.signInProvider,
      emailVerified: identity.emailVerified,
    },
  };
}

/**
 * "Continue with Google" and "Continue with Apple".
 *
 * The app signs in with Firebase and sends the Firebase ID token here, once. This answers with
 * the API's own tokens and Firebase is out of the picture from then on (ARCHITECTURE §8.1,
 * ADR-005). Verifying the token is the easy part; the danger is in deciding *which account*
 * it belongs to. In order:
 *
 *  1. An identity already linked to this Google or Apple account.
 *  2. An identity carrying the same Firebase uid. This is the bridge for the legacy app's
 *     users, whose accounts are keyed by Firebase uid, and the missing identity is recorded so
 *     the next sign-in is a plain step 1.
 *  3. An account with the token's email address — **only when the provider has verified it**.
 *  4. Otherwise, a new supporter account.
 *
 * Step 3 is the one that can hand an account to the wrong person, and it can do so in both
 * directions.
 *
 * An unverified address in a token is a claim, not a fact, so it never matches an account:
 * matching on it would sign anybody who can put an address on a provider account straight
 * into the supporter who owns that address here.
 *
 * The other direction is pre-account takeover. Somebody registers victim@gmail.com with a
 * password they know, cannot verify it, and waits. When the real owner later continues with
 * Google, linking their identity to that account and marking it verified would switch the
 * stranger's password on. So when the matched account's address was never verified, the
 * provider's verification is taken as the proof of ownership the email link would have been,
 * and everything the unverified account had acquired is thrown away: the password hash is
 * cleared, every session is revoked, the display name and language the registrant chose go
 * back to what a new account would start with, and the address is marked verified now. The
 * owner can set a password later through the reset flow, which reaches only their inbox.
 *
 * Once an account is chosen, the rest is a password login in every respect that matters —
 * the same status check, the same session issue through `AuthService.completeSignIn`, the
 * same device context, and the same absence of sign-in events.
 */
@Injectable()
export class SocialSignInService {
  private readonly logger = new Logger(SocialSignInService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly firebase: FirebaseIdTokenVerifier,
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  async signIn(dto: SocialSignInDto, context: SessionContext = {}): Promise<TokenPair> {
    const identity = await this.firebase.verify(dto.idToken);
    const userId = await this.resolveAccount(identity, dto.locale ?? 'ar', context);
    return this.auth.completeSignIn(userId, context);
  }

  /**
   * Resolve, and again if a concurrent sign-in got in first, a bounded number of times.
   *
   * A double-tapped button sends two requests for an identity neither has seen. Both miss
   * steps 1–3, both try to create, and the loser hits a unique constraint — which, unhandled,
   * is a 500 for somebody whose sign-in actually worked. The next pass finds what the winner
   * made at step 1. Postgres may also roll a transaction back to settle a deadlock with some
   * other writer; `link` takes its lock first so that two sign-ins cannot deadlock each other,
   * but nothing here can rule out every other transaction, and the answer is the same.
   *
   * Starting again is always safe: each pass reads everything afresh and writes inside a
   * single transaction, which a lost race rolls back whole. The bound is for a conflict that
   * keeps coming back, which is a fault to report rather than to spin on.
   */
  private async resolveAccount(
    identity: SocialIdentity,
    locale: Locale,
    context: SessionContext,
  ): Promise<string> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.resolveOnce(identity, locale, context);
      } catch (error) {
        const reason = lostRace(error);
        if (reason === null || attempt >= MAX_RESOLUTION_ATTEMPTS) throw error;
        this.logger.log(
          { attempt, reason, provider: identity.provider },
          'Social sign-in lost a race with a concurrent one; resolving again',
        );
      }
    }
  }

  private async resolveOnce(
    identity: SocialIdentity,
    locale: Locale,
    context: SessionContext,
  ): Promise<string> {
    // 1. Already linked.
    const linked = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: identity.provider,
          providerUserId: identity.providerUserId,
        },
      },
      select: { user: { select: ACCOUNT } },
    });
    if (linked) return admit(linked.user).id;

    // 2. The legacy bridge. Oldest first, so the answer cannot change from one sign-in to the
    //    next if an import ever left the same Firebase uid on more than one row.
    const bridged = await this.prisma.authIdentity.findFirst({
      where: { firebaseUid: identity.firebaseUid },
      orderBy: { createdAt: 'asc' },
      select: { user: { select: ACCOUNT } },
    });
    if (bridged) {
      return this.link(admit(bridged.user), identity, 'firebase_uid', locale, context);
    }

    // 3. A verified address that already has an account. `email` is citext, so this matches
    //    regardless of case, exactly as registration's uniqueness does.
    if (identity.email && identity.emailVerified) {
      const owner = await this.prisma.user.findUnique({
        where: { email: identity.email },
        select: ACCOUNT,
      });
      if (owner) {
        return this.link(admit(owner), identity, 'verified_email', locale, context);
      }
    }

    // 4. Somebody new.
    return this.createAccount(identity, locale, context);
  }

  /**
   * Record a provider identity on an existing account, in one transaction with everything
   * that has to happen alongside it, and answer with the account the sign-in lands in.
   *
   * That is `account`, unless a concurrent sign-in linked this same identity first. Then it is
   * wherever the winner linked it, which is where step 1 would send this sign-in a moment
   * later anyway.
   */
  private async link(
    account: Account,
    identity: SocialIdentity,
    matchedBy: MatchedBy,
    locale: Locale,
    context: SessionContext,
  ): Promise<string> {
    const outcome = await this.prisma.$transaction(async (tx) => {
      // The account row is locked before anything is written, and every decision below is
      // made on what the lock returns rather than on what resolution read a moment earlier.
      //
      // Without it, Google and Apple vouching for the same unverified address at the same
      // moment deadlocked, and one of the two sign-ins was a 500. Each transaction's identity
      // insert took KEY SHARE on the user row through its foreign key; each then cleared the
      // outstanding verification link, which changes a unique column and so needs FOR UPDATE,
      // and so waited for the other's KEY SHARE. Reproduced against Postgres before this was
      // written. Locked first, the second sign-in queues behind the first, finds the address
      // already verified, and links its identity like any later sign-in would — rather than
      // taking the account back a second time and revoking the session the first was given.
      //
      // FOR NO KEY UPDATE rather than FOR UPDATE: two of these still cannot hold it at once,
      // but it leaves alone the KEY SHARE that a new session's foreign key check takes, so the
      // owner's other devices are not held up signing in or refreshing meanwhile.
      const [locked] = await tx.$queryRaw<LockedAccount[]>`
        SELECT status, deleted_at, email_verified_at, preferred_locale
        FROM users WHERE id = ${account.id}::uuid FOR NO KEY UPDATE`;
      if (!locked) throw new LostRace('the account was gone by the time it was locked');
      // Suspended a moment ago counts as suspended.
      admit({
        id: account.id,
        status: locked.status,
        deletedAt: locked.deleted_at,
        emailVerifiedAt: locked.email_verified_at,
      });

      // Only step 3 can reach an address nobody has proved, and it only gets there with a
      // provider-verified one — which is exactly the proof the account was missing.
      const provesAddress = matchedBy === 'verified_email' && !locked.email_verified_at;

      // ON CONFLICT DO NOTHING. When a concurrent sign-in is linking this same identity — to
      // this account, or by another step to a different one — this waits for it to commit and
      // then inserts nothing, where a plain insert would fail the whole transaction on the
      // unique index and turn a sign-in that worked into an error.
      const { count } = await tx.authIdentity.createMany({
        data: [{ ...identityRow(identity), userId: account.id }],
        skipDuplicates: true,
      });
      if (count === 0) {
        const winner = await tx.authIdentity.findUnique({
          where: {
            provider_providerUserId: {
              provider: identity.provider,
              providerUserId: identity.providerUserId,
            },
          },
          select: { user: { select: ACCOUNT } },
        });
        if (!winner) throw new LostRace('the identity was unlinked as it was being linked');
        // The winner has already written everything this sign-in would have.
        return { userId: admit(winner.user).id, linked: false, takeover: null };
      }

      let takeover: Takeover | null = null;
      if (provesAddress) {
        // In this transaction, so there is no moment at which the address is verified and a
        // session opened under the old password is still alive. The session this sign-in
        // gets is issued afterwards, by completeSignIn.
        //
        // And before the user row is updated, not after. Clearing the verification link
        // changes a unique column, and an update like that holds the row against foreign key
        // checks until commit: a refresh that had already locked one of these sessions would
        // wait on the row to insert its successor while this waited on that session.
        const sessionsRevoked = await this.tokens.revokeAllForUser(
          account.id,
          'social sign-in verified the address',
          tx,
        );
        await tx.user.update({
          where: { id: account.id },
          data: {
            // Whoever set this password never proved they own the address, and may well not.
            passwordHash: null,
            emailVerifiedAt: new Date(),
            // The outstanding link is moot now, and verifying twice should not be possible.
            emailVerificationTokenHash: null,
            emailVerificationExpiresAt: null,
            // The registrant's language decides which language the owner's emails arrive in,
            // password resets included. It becomes the one this sign-in asked for, as a new
            // account's would.
            preferredLocale: locale,
          },
        });
        // The registrant's display name goes too. It is public — on community posts and the
        // loyalty leaderboard — and it is a name the owner never chose. Cleared, not replaced
        // with the provider's name, for the reason createAccount gives for not copying it.
        const { count: namesCleared } = await tx.userProfile.updateMany({
          where: { userId: account.id, displayName: { not: null } },
          data: { displayName: null },
        });
        takeover = {
          sessionsRevoked,
          displayNameCleared: namesCleared > 0,
          previousLocale: locked.preferred_locale,
        };
      }

      await this.audit.record(
        {
          action: 'user.identity_linked',
          entityType: 'user',
          entityId: account.id,
          actorUserId: account.id,
          ...(context.ipAddress ? { actorIp: context.ipAddress } : {}),
          ...(takeover ? { beforeState: { preferredLocale: takeover.previousLocale } } : {}),
          afterState: {
            provider: identity.provider,
            matchedBy,
            ...(takeover
              ? {
                  addressVerified: true,
                  passwordCleared: true,
                  sessionsRevoked: takeover.sessionsRevoked,
                  // Whether there was a name to clear, never the name itself: this log can
                  // be neither corrected nor erased.
                  displayNameCleared: takeover.displayNameCleared,
                  preferredLocale: locale,
                }
              : {}),
          },
        },
        tx,
      );
      return { userId: account.id, linked: true, takeover };
    });

    if (outcome.takeover) {
      this.logger.warn(
        { userId: outcome.userId, provider: identity.provider },
        'Social sign-in proved an unverified address: password, display name and language reset, sessions revoked',
      );
    } else if (outcome.linked) {
      this.logger.log(
        { userId: outcome.userId, provider: identity.provider, matchedBy },
        'Linked a social identity to an existing account',
      );
    } else {
      this.logger.log(
        { userId: outcome.userId, provider: identity.provider },
        'A concurrent sign-in linked this identity first; signed in where it did',
      );
    }
    return outcome.userId;
  }

  /** Step 4: a new supporter, made the way registration makes one, already verified. */
  private async createAccount(
    identity: SocialIdentity,
    locale: Locale,
    context: SessionContext,
  ): Promise<string> {
    // Only a verified address is stored. An unverified one would take the unique slot from
    // whoever really owns it — and step 3 would later hand them this account, with this
    // provider identity still attached for its creator to sign in with.
    const email = identity.emailVerified ? identity.email : null;

    // A phone number stands in only when there is no address, and only when nobody already
    // has it: nothing links accounts by phone, so a number in use cannot become a second
    // account's only way of being reached.
    const phone =
      !email && identity.phoneNumber && !(await this.phoneInUse(identity.phoneNumber))
        ? identity.phoneNumber
        : null;

    if (!email && !phone) {
      throw new AppError(
        ErrorCode.SOCIAL_EMAIL_REQUIRED,
        'A new account needs an email address, and this sign-in did not share a verified one. ' +
          'Allow your email to be shared when signing in, or register with an email address.',
      );
    }

    // The provider's `name` claim is deliberately not copied into the profile. Display names
    // are public — on community posts and the loyalty leaderboard — and the legal name on a
    // supporter's Google account is not a name they chose to show there.
    const supporter = await newSupporterRows(this.prisma);
    const userId = uuidv7();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          id: userId,
          ...(email ? { email, emailVerifiedAt: new Date() } : {}),
          // Stored, but not marked verified: no claim in the token says anybody checked it.
          ...(phone ? { phone } : {}),
          preferredLocale: locale,
          ...supporter,
          authIdentities: { create: identityRow(identity) },
        },
      });

      await this.audit.record(
        {
          action: 'user.registered',
          entityType: 'user',
          entityId: userId,
          actorUserId: userId,
          ...(context.ipAddress ? { actorIp: context.ipAddress } : {}),
          afterState: { provider: identity.provider },
        },
        tx,
      );
    });

    return userId;
  }

  private async phoneInUse(phone: string): Promise<boolean> {
    const holder = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
    return holder !== null;
  }
}
