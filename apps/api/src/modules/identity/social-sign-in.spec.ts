import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, ErrorCode } from '@/shared/errors/error-codes';
import type { AuditEntry, AuditService } from '@/shared/audit/audit.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuthService } from './auth.service';
import type { FirebaseIdTokenVerifier, SocialIdentity } from './firebase-id-token';
import { SocialSignInService } from './social-sign-in.service';
import type { TokenService } from './token.service';

/**
 * Which account a verified Google or Apple sign-in lands in.
 *
 * Verification proves who the token belongs to; these prove what is done with that. The case
 * that matters most is the pre-account takeover: a stranger registers somebody's address with
 * a password they know and never verifies it, and the owner's first "Continue with Google"
 * must take the account back rather than switch the stranger's password on.
 *
 * The database is an in-memory fake that keeps uniqueness and the email-or-phone check the way
 * Postgres does, because the race and phone-only cases lean on exactly those. It also logs
 * what was done in order, and lets a test act as a concurrent sign-in at the moments that
 * matter — while the account lock is awaited, as an identity is inserted — so the decisions
 * made after losing a race are proved here. The real thing, races included, is exercised by
 * social-sign-in.integration.spec.ts.
 */

type Status = 'active' | 'suspended' | 'deleted';

interface UserRow {
  id: string;
  email: string | null;
  phone: string | null;
  passwordHash: string | null;
  emailVerifiedAt: Date | null;
  emailVerificationTokenHash: string | null;
  emailVerificationExpiresAt: Date | null;
  status: Status;
  deletedAt: Date | null;
  preferredLocale: string;
  roleIds: string[];
  profile: { displayName?: string | null } | null;
  hasNotificationPreferences: boolean;
}

interface IdentityData {
  id: string;
  provider: string;
  providerUserId: string;
  firebaseUid: string | null;
  providerMetadata: unknown;
}

interface IdentityRow extends IdentityData {
  userId: string;
  createdAt: Date;
}

interface UserCreateData {
  id: string;
  email?: string;
  emailVerifiedAt?: Date;
  phone?: string;
  preferredLocale: string;
  profile: { create: { displayName?: string } };
  notificationPreferences: { create: object };
  roles: { create: { roleId: string } };
  authIdentities: { create: IdentityData };
}

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

/**
 * A deadlock exactly as Prisma 6.19 reported the one this service used to hit: an *unknown*
 * request error, the SQLSTATE nowhere but the message.
 */
const deadlock = () =>
  new Prisma.PrismaClientUnknownRequestError(
    'Error occurred during query execution:\nConnectorError(ConnectorError { user_facing_error: ' +
      'None, kind: QueryError(PostgresError { code: "40P01", message: "deadlock detected", ' +
      'severity: "ERROR", detail: None, column: None, hint: None }), transient: false })',
    { clientVersion: 'test' },
  );

/** Prisma's documented code for the same thing. */
const writeConflict = () =>
  new Prisma.PrismaClientKnownRequestError(
    'Transaction failed due to a write conflict or a deadlock. Please retry your transaction',
    { code: 'P2034', clientVersion: 'test' },
  );

/** A raw query's failure, which carries the SQLSTATE as it is. */
const serializationFailure = () =>
  new Prisma.PrismaClientKnownRequestError('Raw query failed. Code: `40001`.', {
    code: 'P2010',
    clientVersion: 'test',
    meta: { code: '40001', message: 'could not serialize access due to concurrent update' },
  });

/** Runs `work` as a promise, so a throw inside it arrives as a rejection, the way Prisma's do. */
function settle<T>(work: () => T): Promise<T> {
  return new Promise((resolve) => resolve(work()));
}

class FakeDatabase {
  users: UserRow[] = [];
  identities: IdentityRow[] = [];
  /** What was done, in order: how a test sees that the lock comes before every write. */
  operations: string[] = [];
  /** How many transactions were begun, including any rolled back. */
  transactions = 0;
  /** Runs inside the next account insert — how a test makes a concurrent twin win the race. */
  beforeNextUserCreate: (() => void) | null = null;
  /** Runs while the account lock is awaited — a concurrent sign-in that held it, and committed. */
  whileWaitingForLock: (() => void) | null = null;
  /** Runs inside the next identity insert — a concurrent sign-in committing the same identity. */
  beforeNextIdentityInsert: (() => void) | null = null;
  /** Errors the next transactions fail with before doing anything, as a deadlock's victim does. */
  failNextTransactions: Error[] = [];

  readonly role = {
    findUnique: () => Promise.resolve({ id: 'role-fan' }),
  };

  readonly user = {
    findUnique: ({ where }: { where: { email?: string; phone?: string } }) =>
      Promise.resolve(
        this.users.find((u) =>
          where.email !== undefined
            ? // citext: the column compares without regard to case.
              u.email?.toLowerCase() === where.email.toLowerCase()
            : u.phone === where.phone,
        ) ?? null,
      ),
    create: ({ data }: { data: UserCreateData }) => settle(() => this.createUser(data)),
    update: ({ where, data }: { where: { id: string }; data: Partial<UserRow> }) =>
      settle(() => {
        this.operations.push('update user');
        return Object.assign(this.userById(where.id), data);
      }),
  };

  readonly userProfile = {
    updateMany: ({
      where,
      data,
    }: {
      where: { userId: string; displayName?: { not: null } };
      data: { displayName: string | null };
    }) =>
      settle(() => {
        this.operations.push('clear display name');
        const profile = this.userById(where.userId).profile;
        const matches =
          profile !== null && (!where.displayName || (profile.displayName ?? null) !== null);
        if (matches) Object.assign(profile, data);
        return { count: matches ? 1 : 0 };
      }),
  };

  /** The account lock `link` takes, and nothing else: any other raw query fails the test. */
  $queryRaw(strings: TemplateStringsArray, ...values: unknown[]) {
    return settle(() => {
      const sql = strings.join('?');
      if (!/\bFROM users\b[\s\S]*\bFOR NO KEY UPDATE\b/.test(sql)) {
        throw new Error(`unexpected raw query: ${sql}`);
      }
      this.operations.push('lock account');
      this.whileWaitingForLock?.();
      this.whileWaitingForLock = null;
      const user = this.users.find((u) => u.id === values[0]);
      return user
        ? [
            {
              status: user.status,
              deleted_at: user.deletedAt,
              email_verified_at: user.emailVerifiedAt,
              preferred_locale: user.preferredLocale,
            },
          ]
        : [];
    });
  }

  readonly authIdentity = {
    findUnique: ({
      where,
    }: {
      where: { provider_providerUserId: { provider: string; providerUserId: string } };
    }) => {
      const { provider, providerUserId } = where.provider_providerUserId;
      const row = this.identities.find(
        (i) => i.provider === provider && i.providerUserId === providerUserId,
      );
      return Promise.resolve(row ? { user: this.userById(row.userId) } : null);
    },
    findFirst: ({ where }: { where: { firebaseUid: string } }) => {
      const row = this.identities
        .filter((i) => i.firebaseUid === where.firebaseUid)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
      return Promise.resolve(row ? { user: this.userById(row.userId) } : null);
    },
    create: ({ data }: { data: IdentityData & { userId: string } }) =>
      settle(() => this.addIdentity(data.userId, data)),
    createMany: ({
      data,
      skipDuplicates,
    }: {
      data: (IdentityData & { userId: string })[];
      skipDuplicates?: boolean;
    }) =>
      settle(() => {
        this.operations.push('insert identity');
        this.beforeNextIdentityInsert?.();
        this.beforeNextIdentityInsert = null;
        let count = 0;
        for (const row of data) {
          // ON CONFLICT DO NOTHING, which is what skipDuplicates asks Postgres for.
          if (skipDuplicates && this.identityTaken(row)) continue;
          this.addIdentity(row.userId, row);
          count += 1;
        }
        return { count };
      }),
  };

  $transaction<T>(work: (tx: this) => Promise<T>): Promise<T> {
    this.transactions += 1;
    const failure = this.failNextTransactions.shift();
    return failure ? Promise.reject(failure) : work(this);
  }

  seedUser(overrides: Partial<UserRow> = {}): UserRow {
    const row: UserRow = {
      id: `user-${this.users.length + 1}`,
      email: null,
      phone: null,
      passwordHash: null,
      emailVerifiedAt: null,
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
      status: 'active',
      deletedAt: null,
      preferredLocale: 'ar',
      roleIds: ['role-fan'],
      profile: {},
      hasNotificationPreferences: true,
      ...overrides,
    };
    this.users.push(row);
    return row;
  }

  seedIdentity(userId: string, overrides: Partial<IdentityData> = {}): IdentityRow {
    return this.addIdentity(userId, {
      id: `identity-${this.identities.length + 1}`,
      provider: 'google',
      providerUserId: '109876543210',
      firebaseUid: null,
      providerMetadata: null,
      ...overrides,
    });
  }

  private createUser(data: UserCreateData): UserRow {
    this.beforeNextUserCreate?.();
    this.beforeNextUserCreate = null;
    // chk_users_has_identifier, as the migration adds it.
    if (!data.email && !data.phone) throw new Error('violates chk_users_has_identifier');
    if (
      data.email &&
      this.users.some((u) => u.email?.toLowerCase() === data.email?.toLowerCase())
    ) {
      throw uniqueViolation();
    }
    if (data.phone && this.users.some((u) => u.phone === data.phone)) throw uniqueViolation();
    this.assertIdentityFree(data.authIdentities.create);

    const row = this.seedUser({
      id: data.id,
      email: data.email ?? null,
      phone: data.phone ?? null,
      emailVerifiedAt: data.emailVerifiedAt ?? null,
      preferredLocale: data.preferredLocale,
      roleIds: [data.roles.create.roleId],
      profile: data.profile.create.displayName
        ? { displayName: data.profile.create.displayName }
        : {},
      hasNotificationPreferences: Boolean(data.notificationPreferences.create),
    });
    this.addIdentity(row.id, data.authIdentities.create);
    return row;
  }

  private addIdentity(userId: string, data: IdentityData): IdentityRow {
    this.assertIdentityFree(data);
    const row: IdentityRow = { ...data, userId, createdAt: new Date() };
    this.identities.push(row);
    return row;
  }

  private identityTaken(data: IdentityData): boolean {
    return this.identities.some(
      (i) => i.provider === data.provider && i.providerUserId === data.providerUserId,
    );
  }

  private assertIdentityFree(data: IdentityData): void {
    if (this.identityTaken(data)) throw uniqueViolation();
  }

  private userById(id: string): UserRow {
    const user = this.users.find((u) => u.id === id);
    if (!user) throw new Error(`no user ${id}`);
    return user;
  }
}

function googleIdentity(overrides: Partial<SocialIdentity> = {}): SocialIdentity {
  return {
    provider: 'google',
    providerUserId: '109876543210',
    firebaseUid: 'firebase-uid-1',
    signInProvider: 'google.com',
    email: 'fan@example.test',
    emailVerified: true,
    phoneNumber: null,
    ...overrides,
  };
}

const context = { ipAddress: '203.0.113.7', userAgent: 'SakhninApp/1.0 (iPhone)' };

let db: FakeDatabase;
let identity: SocialIdentity;
let audits: AuditEntry[];

const verifier = { verify: vi.fn((_idToken: string) => Promise.resolve(identity)) };
const auth = {
  completeSignIn: vi.fn((userId: string, _context: object) =>
    Promise.resolve({
      accessToken: `access:${userId}`,
      refreshToken: 'refresh',
      expiresIn: 900,
    }),
  ),
};
const tokens = {
  revokeAllForUser: vi.fn((_userId: string, _reason: string, _tx?: unknown) => {
    db.operations.push('revoke sessions');
    return Promise.resolve(2);
  }),
};
const audit = {
  record: vi.fn((entry: AuditEntry, _tx?: unknown) => {
    audits.push(entry);
    return Promise.resolve();
  }),
};

function signIn(locale?: 'ar' | 'he' | 'en') {
  const service = new SocialSignInService(
    db as unknown as PrismaService,
    verifier as unknown as FirebaseIdTokenVerifier,
    auth as unknown as AuthService,
    tokens as unknown as TokenService,
    audit as unknown as AuditService,
  );
  return service.signIn(
    { idToken: 'a-firebase-id-token', ...(locale ? { locale } : {}) },
    context,
  );
}

async function refusal(attempt: Promise<unknown>): Promise<AppError> {
  const outcome = await attempt.then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(outcome).toBeInstanceOf(AppError);
  return outcome as AppError;
}

beforeEach(() => {
  db = new FakeDatabase();
  identity = googleIdentity();
  audits = [];
  vi.clearAllMocks();
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('1. an identity that is already linked', () => {
  it('signs in its account and writes nothing', async () => {
    const user = db.seedUser({ email: 'fan@example.test', emailVerifiedAt: new Date() });
    db.seedIdentity(user.id);

    await expect(signIn()).resolves.toMatchObject({ accessToken: `access:${user.id}` });

    // The same completion login uses, with the caller's device context.
    expect(auth.completeSignIn).toHaveBeenCalledWith(user.id, context);
    expect(db.users).toHaveLength(1);
    expect(db.identities).toHaveLength(1);
    // A routine sign-in emits nothing, as a routine password login emits nothing.
    expect(audits).toEqual([]);
  });

  it('refuses a suspended account with the code login uses', async () => {
    const user = db.seedUser({ email: 'fan@example.test', status: 'suspended' });
    db.seedIdentity(user.id);

    const error = await refusal(signIn());

    expect(error.code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);
    expect(error.status).toBe(401);
    expect(auth.completeSignIn).not.toHaveBeenCalled();
  });

  it('refuses a deleted account', async () => {
    const user = db.seedUser({ email: 'fan@example.test', deletedAt: new Date('2026-10-01') });
    db.seedIdentity(user.id);

    expect((await refusal(signIn())).code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);
    expect(auth.completeSignIn).not.toHaveBeenCalled();
  });
});

describe('2. the legacy bridge', () => {
  it('finds the account by Firebase uid and records the missing identity', async () => {
    // A legacy account keyed by Firebase uid, under a different provider and address — so
    // nothing but the uid could have found it.
    const legacy = db.seedUser({
      email: 'old-address@example.test',
      emailVerifiedAt: new Date(),
    });
    db.seedIdentity(legacy.id, {
      provider: 'apple',
      providerUserId: 'legacy-apple-id',
      firebaseUid: 'firebase-uid-1',
    });

    await signIn();

    expect(auth.completeSignIn).toHaveBeenCalledWith(legacy.id, context);
    expect(db.identities.find((i) => i.provider === 'google')).toMatchObject({
      userId: legacy.id,
      providerUserId: '109876543210',
      firebaseUid: 'firebase-uid-1',
      providerMetadata: { signInProvider: 'google.com', emailVerified: true },
    });
    expect(audits).toMatchObject([
      {
        action: 'user.identity_linked',
        entityId: legacy.id,
        actorUserId: legacy.id,
        actorIp: '203.0.113.7',
        afterState: { provider: 'google', matchedBy: 'firebase_uid' },
      },
    ]);
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('and the next sign-in is a plain step 1', async () => {
    const legacy = db.seedUser({
      email: 'old-address@example.test',
      emailVerifiedAt: new Date(),
    });
    db.seedIdentity(legacy.id, {
      provider: 'apple',
      providerUserId: 'legacy-apple-id',
      firebaseUid: 'firebase-uid-1',
    });

    await signIn();
    await signIn();

    expect(db.identities).toHaveLength(2);
    expect(audits).toHaveLength(1);
  });

  it('turns a suspended legacy account away without linking anything', async () => {
    const legacy = db.seedUser({ email: 'old-address@example.test', status: 'suspended' });
    db.seedIdentity(legacy.id, {
      provider: 'apple',
      providerUserId: 'x',
      firebaseUid: 'firebase-uid-1',
    });

    expect((await refusal(signIn())).code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);
    expect(db.identities).toHaveLength(1);
    expect(audits).toEqual([]);
  });
});

describe('3. an account with the same address', () => {
  it('links a verified account, leaving its password, sessions, name and language alone', async () => {
    const owner = db.seedUser({
      email: 'Fan@Example.test',
      emailVerifiedAt: new Date('2026-01-01'),
      passwordHash: '$argon2id$owner',
      preferredLocale: 'he',
      profile: { displayName: 'Abu Khaled' },
    });

    await signIn('en');

    expect(auth.completeSignIn).toHaveBeenCalledWith(owner.id, context);
    expect(db.identities).toMatchObject([{ userId: owner.id, provider: 'google' }]);
    expect(owner.passwordHash).toBe('$argon2id$owner');
    expect(owner.emailVerifiedAt).toEqual(new Date('2026-01-01'));
    // The owner chose these, and a new way in is no reason to change them.
    expect(owner.preferredLocale).toBe('he');
    expect(owner.profile).toEqual({ displayName: 'Abu Khaled' });
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(audits[0]?.afterState).toEqual({ provider: 'google', matchedBy: 'verified_email' });
    expect(audits[0]?.beforeState).toBeUndefined();
  });

  it('takes an unverified account back from whoever registered the address first', async () => {
    // The stranger's account: their password, their choice of public name and of language,
    // and a verification link they cannot open.
    const squatted = db.seedUser({
      email: 'fan@example.test',
      passwordHash: '$argon2id$stranger',
      emailVerificationTokenHash: 'outstanding-link',
      emailVerificationExpiresAt: new Date('2026-12-01'),
      preferredLocale: 'he',
      profile: { displayName: 'Not the owner' },
    });

    await signIn('en');

    // Google has proved the address, so it is verified now — and nothing the stranger put on
    // the account survives that.
    expect(squatted.passwordHash).toBeNull();
    expect(squatted.emailVerifiedAt).toBeInstanceOf(Date);
    expect(squatted.emailVerificationTokenHash).toBeNull();
    expect(squatted.emailVerificationExpiresAt).toBeNull();
    expect(db.identities).toMatchObject([{ userId: squatted.id, provider: 'google' }]);
    // What a new account made by this sign-in would have: no public name, and the language
    // the app asked for.
    expect(squatted.profile?.displayName).toBeNull();
    expect(squatted.preferredLocale).toBe('en');

    // Every session revoked, inside the same transaction as the link...
    expect(tokens.revokeAllForUser).toHaveBeenCalledWith(squatted.id, expect.any(String), db);
    // ...and before the owner's own session is issued, or it would be revoked with the rest.
    const revokedAt = tokens.revokeAllForUser.mock.invocationCallOrder[0] ?? Infinity;
    const issuedAt = auth.completeSignIn.mock.invocationCallOrder[0] ?? -Infinity;
    expect(revokedAt).toBeLessThan(issuedAt);
    expect(auth.completeSignIn).toHaveBeenCalledWith(squatted.id, context);

    // One entry that says everything that was reset, the stranger's language included, and
    // the stranger's chosen name not at all.
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      action: 'user.identity_linked',
      entityId: squatted.id,
      beforeState: { preferredLocale: 'he' },
      afterState: {
        provider: 'google',
        matchedBy: 'verified_email',
        addressVerified: true,
        passwordCleared: true,
        sessionsRevoked: 2,
        displayNameCleared: true,
        preferredLocale: 'en',
      },
    });
    expect(JSON.stringify(audits)).not.toContain('Not the owner');
  });

  it('resets the language to Arabic when the app sends none', async () => {
    const squatted = db.seedUser({
      email: 'fan@example.test',
      passwordHash: '$argon2id$stranger',
      preferredLocale: 'en',
    });

    await signIn();

    expect(squatted.preferredLocale).toBe('ar');
    expect(audits[0]).toMatchObject({
      beforeState: { preferredLocale: 'en' },
      afterState: { preferredLocale: 'ar' },
    });
  });

  it('records that there was no name to clear when the registrant chose none', async () => {
    db.seedUser({
      email: 'fan@example.test',
      passwordHash: '$argon2id$stranger',
      profile: {},
    });

    await signIn();

    expect(audits[0]?.afterState).toMatchObject({ displayNameCleared: false });
  });

  it('locks the account before it writes anything, and revokes before it updates', async () => {
    db.seedUser({ email: 'fan@example.test', passwordHash: '$argon2id$stranger' });

    await signIn();

    // The lock first is what keeps two providers proving the address at once from
    // deadlocking. Sessions before the user row, because the row update is the one that
    // holds the row against a refresh's foreign key check.
    expect(db.operations).toEqual([
      'lock account',
      'insert identity',
      'revoke sessions',
      'update user',
      'clear display name',
    ]);
  });

  it('never matches on an address the provider has not verified', async () => {
    // Otherwise anybody able to put an address on a provider account would be signed into the
    // supporter who owns that address here.
    const owner = db.seedUser({
      email: 'fan@example.test',
      emailVerifiedAt: new Date(),
      passwordHash: '$argon2id$owner',
    });
    identity = googleIdentity({ emailVerified: false });

    const error = await refusal(signIn());

    // With the address unusable and no phone, there is nothing to make an account from either.
    expect(error.code).toBe(ErrorCode.SOCIAL_EMAIL_REQUIRED);
    expect(db.identities).toEqual([]);
    expect(db.users).toEqual([owner]);
    expect(owner.passwordHash).toBe('$argon2id$owner');
    expect(auth.completeSignIn).not.toHaveBeenCalled();
  });

  it('turns a suspended account away before linking or clearing anything', async () => {
    const suspended = db.seedUser({
      email: 'fan@example.test',
      status: 'suspended',
      passwordHash: '$argon2id$suspended',
    });

    expect((await refusal(signIn())).code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);

    expect(db.identities).toEqual([]);
    expect(suspended.passwordHash).toBe('$argon2id$suspended');
    expect(suspended.emailVerifiedAt).toBeNull();
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(audits).toEqual([]);
  });

  it('turns away an account suspended while it waited for the lock', async () => {
    const squatted = db.seedUser({
      email: 'fan@example.test',
      passwordHash: '$argon2id$stranger',
    });
    db.whileWaitingForLock = () => {
      squatted.status = 'suspended';
    };

    expect((await refusal(signIn())).code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);

    expect(db.identities).toEqual([]);
    expect(squatted.passwordHash).toBe('$argon2id$stranger');
    expect(audits).toEqual([]);
  });
});

describe('4. somebody new', () => {
  it('creates a verified supporter account the way registration does', async () => {
    await signIn('he');

    expect(db.users).toHaveLength(1);
    const [user] = db.users;
    expect(user).toMatchObject({
      email: 'fan@example.test',
      phone: null,
      passwordHash: null,
      preferredLocale: 'he',
      roleIds: ['role-fan'],
      status: 'active',
      hasNotificationPreferences: true,
      // Display names are public; the provider's legal name is not copied into one.
      profile: {},
    });
    expect(user?.emailVerifiedAt).toBeInstanceOf(Date);
    expect(db.identities).toMatchObject([
      {
        userId: user?.id,
        provider: 'google',
        providerUserId: '109876543210',
        firebaseUid: 'firebase-uid-1',
        providerMetadata: { signInProvider: 'google.com', emailVerified: true },
      },
    ]);
    expect(audits).toMatchObject([
      {
        action: 'user.registered',
        entityId: user?.id,
        actorUserId: user?.id,
        actorIp: '203.0.113.7',
        afterState: { provider: 'google' },
      },
    ]);
    expect(auth.completeSignIn).toHaveBeenCalledWith(user?.id, context);
  });

  it('defaults to Arabic when the app sends no locale', async () => {
    await signIn();
    expect(db.users[0]?.preferredLocale).toBe('ar');
  });

  it('takes an Apple private-relay address as the verified address it is', async () => {
    identity = googleIdentity({
      provider: 'apple',
      signInProvider: 'apple.com',
      providerUserId: '001234.0a1b2c3d4e5f.0123',
      email: 'k7x2m9q4rt@privaterelay.appleid.com',
    });

    await signIn();

    expect(db.users[0]).toMatchObject({ email: 'k7x2m9q4rt@privaterelay.appleid.com' });
    expect(db.users[0]?.emailVerifiedAt).toBeInstanceOf(Date);
    expect(db.identities[0]).toMatchObject({ provider: 'apple' });
  });

  it('asks for an email address when there is neither an address nor a phone', async () => {
    identity = googleIdentity({ email: null, emailVerified: false });

    const error = await refusal(signIn());

    expect(error.code).toBe(ErrorCode.SOCIAL_EMAIL_REQUIRED);
    expect(error.status).toBe(422);
    expect(db.users).toEqual([]);
    expect(db.identities).toEqual([]);
  });

  it('makes a phone-only account when the provider shared a phone number but no address', async () => {
    identity = googleIdentity({
      email: null,
      emailVerified: false,
      phoneNumber: '+972501234567',
    });

    await signIn();

    expect(db.users[0]).toMatchObject({
      email: null,
      phone: '+972501234567',
      emailVerifiedAt: null,
    });
    expect(db.identities).toHaveLength(1);
  });

  it('does not give a phone number already in use to a second account', async () => {
    db.seedUser({ phone: '+972501234567' });
    identity = googleIdentity({
      email: null,
      emailVerified: false,
      phoneNumber: '+972501234567',
    });

    expect((await refusal(signIn())).code).toBe(ErrorCode.SOCIAL_EMAIL_REQUIRED);
    expect(db.users).toHaveLength(1);
  });

  it('does not store an unverified address on a new account', async () => {
    // It would take the address from whoever owns it, and step 3 would later hand them this
    // account with its creator's identity still attached.
    identity = googleIdentity({ emailVerified: false, phoneNumber: '+972501234567' });

    await signIn();

    expect(db.users[0]).toMatchObject({ email: null, phone: '+972501234567' });
  });
});

describe('races and failures', () => {
  it('lands in the account a concurrent twin request created first', async () => {
    // Both requests missed steps 1–3; the twin's rows appear as this one tries to insert.
    let twinId = '';
    db.beforeNextUserCreate = () => {
      const twin = db.seedUser({ email: 'fan@example.test', emailVerifiedAt: new Date() });
      db.seedIdentity(twin.id, { firebaseUid: 'firebase-uid-1' });
      twinId = twin.id;
    };

    await expect(signIn()).resolves.toBeTruthy();

    expect(auth.completeSignIn).toHaveBeenCalledWith(twinId, context);
    expect(db.users).toHaveLength(1);
    expect(db.identities).toHaveLength(1);
  });

  it('touches nothing when the token does not verify', async () => {
    verifier.verify.mockRejectedValueOnce(
      new AppError(ErrorCode.INVALID_SOCIAL_TOKEN, 'That sign-in could not be verified.'),
    );
    db.seedUser({ email: 'fan@example.test' });

    expect((await refusal(signIn())).code).toBe(ErrorCode.INVALID_SOCIAL_TOKEN);
    expect(db.identities).toEqual([]);
    expect(auth.completeSignIn).not.toHaveBeenCalled();
  });
});

describe('two sign-ins taking the same account back at once', () => {
  function squattedAccount() {
    return db.seedUser({
      email: 'fan@example.test',
      passwordHash: '$argon2id$stranger',
      emailVerificationTokenHash: 'outstanding-link',
      preferredLocale: 'he',
      profile: { displayName: 'Not the owner' },
    });
  }

  it('links the second provider as an ordinary sign-in once the first has taken it back', async () => {
    // Apple proved the same address a moment earlier and held the lock this sign-in queued
    // for. What it finds when the lock is granted is an account already taken back.
    const account = squattedAccount();
    db.whileWaitingForLock = () => {
      account.passwordHash = null;
      account.emailVerifiedAt = new Date();
      account.emailVerificationTokenHash = null;
      account.preferredLocale = 'ar';
      account.profile = { displayName: null };
      db.seedIdentity(account.id, { provider: 'apple', providerUserId: 'apple-twin' });
    };

    await signIn('en');

    expect(auth.completeSignIn).toHaveBeenCalledWith(account.id, context);
    expect(db.identities.map((i) => i.provider).sort()).toEqual(['apple', 'google']);
    // No second takeover: the session Apple's sign-in was just given survives, and the
    // language the first sign-in set is not overwritten by this one's.
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(account.preferredLocale).toBe('ar');
    expect(audits).toHaveLength(1);
    expect(audits[0]?.afterState).toEqual({ provider: 'google', matchedBy: 'verified_email' });
  });

  it('signs in where a double-tapped twin linked the same identity, writing nothing of its own', async () => {
    const account = squattedAccount();
    db.whileWaitingForLock = () => {
      account.passwordHash = null;
      account.emailVerifiedAt = new Date();
      db.seedIdentity(account.id);
    };

    await signIn();

    expect(auth.completeSignIn).toHaveBeenCalledWith(account.id, context);
    expect(db.identities).toHaveLength(1);
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(audits).toEqual([]);
    // Settled inside the one transaction: no unique violation, so no second pass.
    expect(db.transactions).toBe(1);
  });

  it('follows the identity to whichever account a concurrent sign-in linked it to', async () => {
    // The unique race on (provider, providerUserId): another sign-in committed this identity
    // to a different account while this one was inserting it. The winner decides.
    const account = squattedAccount();
    let elsewhere = '';
    db.beforeNextIdentityInsert = () => {
      const other = db.seedUser({ email: 'other@example.test', emailVerifiedAt: new Date() });
      db.seedIdentity(other.id);
      elsewhere = other.id;
    };

    await signIn();

    expect(auth.completeSignIn).toHaveBeenCalledWith(elsewhere, context);
    expect(db.identities).toMatchObject([{ userId: elsewhere }]);
    // The squatted account is not taken back by an identity that is not linked to it.
    expect(account.passwordHash).toBe('$argon2id$stranger');
    expect(account.emailVerifiedAt).toBeNull();
    expect(account.profile).toEqual({ displayName: 'Not the owner' });
    expect(tokens.revokeAllForUser).not.toHaveBeenCalled();
    expect(audits).toEqual([]);
  });

  it('refuses to follow the identity into an account that cannot sign in', async () => {
    squattedAccount();
    db.beforeNextIdentityInsert = () => {
      const other = db.seedUser({ email: 'other@example.test', status: 'suspended' });
      db.seedIdentity(other.id);
    };

    expect((await refusal(signIn())).code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);
    expect(auth.completeSignIn).not.toHaveBeenCalled();
  });
});

describe('a transaction Postgres rolls back', () => {
  it.each([
    ['a deadlock, as Prisma 6.19 reports one', deadlock],
    ['a write conflict (P2034)', writeConflict],
    ['a serialization failure from a raw query', serializationFailure],
  ])('starts again after %s, and takes the account back once', async (_name, conflict) => {
    const squatted = db.seedUser({ email: 'fan@example.test', passwordHash: '$argon2id$x' });
    db.failNextTransactions = [conflict()];

    await expect(signIn()).resolves.toMatchObject({ accessToken: `access:${squatted.id}` });

    expect(db.transactions).toBe(2);
    expect(squatted.passwordHash).toBeNull();
    expect(db.identities).toHaveLength(1);
    expect(audits).toHaveLength(1);
  });

  it('gives up after three attempts at a conflict that keeps coming back', async () => {
    db.seedUser({ email: 'fan@example.test', passwordHash: '$argon2id$x' });
    const third = deadlock();
    db.failNextTransactions = [deadlock(), deadlock(), third, deadlock()];

    await expect(signIn()).rejects.toBe(third);

    expect(db.transactions).toBe(3);
    expect(db.identities).toEqual([]);
    expect(auth.completeSignIn).not.toHaveBeenCalled();
  });

  it('does not start again for a failure that is not a lost race', async () => {
    db.seedUser({ email: 'fan@example.test', passwordHash: '$argon2id$x' });
    const outage = new Prisma.PrismaClientKnownRequestError("Can't reach database server", {
      code: 'P1001',
      clientVersion: 'test',
    });
    db.failNextTransactions = [outage];

    await expect(signIn()).rejects.toBe(outage);

    expect(db.transactions).toBe(1);
  });

  it('decides again when the account it chose is gone by the time it is locked', async () => {
    const vanishing = db.seedUser({ email: 'fan@example.test', passwordHash: '$argon2id$x' });
    db.whileWaitingForLock = () => {
      db.users = db.users.filter((u) => u !== vanishing);
    };

    await signIn();

    // The second pass finds no account with the address and makes one, as step 4 does.
    expect(db.users).toHaveLength(1);
    expect(db.users[0]?.id).not.toBe(vanishing.id);
    expect(auth.completeSignIn).toHaveBeenCalledWith(db.users[0]?.id, context);
  });
});
