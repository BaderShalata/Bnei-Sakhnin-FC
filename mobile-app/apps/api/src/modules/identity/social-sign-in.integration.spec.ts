import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';

import { closeDatabase, prisma } from '@/test/integration-setup';
import type { AuditEntry, AuditService } from '@/shared/audit/audit.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { OutboxService } from '@/shared/outbox/outbox.service';
import { AuthService } from './auth.service';
import type { FirebaseIdTokenVerifier, SocialIdentity } from './firebase-id-token';
import { PasswordService } from './password.service';
import { SocialSignInService } from './social-sign-in.service';
import { TokenService } from './token.service';

/**
 * Social sign-in against a real database.
 *
 * The unit suite proves the decisions; this proves the rows. Five things here only Postgres
 * can answer: that `citext` really does match an address regardless of case, that a
 * phone-only account satisfies `chk_users_has_identifier`, that two simultaneous first
 * sign-ins really do collide on a unique index and recover into one account, that the
 * takeover branch leaves the stranger's session revoked and the owner's alive, and that two
 * sign-ins taking the same account back at once queue on its row lock instead of deadlocking.
 *
 * Token verification is replaced by a lookup table — it has its own suite — so every
 * identity here is a fresh random one. Audit entries are recorded in memory rather than
 * written, so nothing append-only pins these accounts, and every one is deleted afterwards.
 */

const issued = new Map<string, SocialIdentity>();
const verifier = {
  verify: (idToken: string) => {
    const identity = issued.get(idToken);
    return identity
      ? Promise.resolve(identity)
      : Promise.reject(new Error('unknown test token'));
  },
} as unknown as FirebaseIdTokenVerifier;

const audits: AuditEntry[] = [];
/**
 * Runs inside the next audit write. The write happens inside the linking transaction, after
 * everything else, so this is how a test holds that transaction open — lock and all.
 */
let beforeNextAudit: (() => Promise<void>) | null = null;
const audit = {
  record: async (entry: AuditEntry) => {
    const hold = beforeNextAudit;
    beforeNextAudit = null;
    await hold?.();
    audits.push(entry);
  },
} as unknown as AuditService;
const outbox = { enqueue: () => Promise.resolve() } as unknown as OutboxService;

const db = prisma as unknown as PrismaService;
const tokens = new TokenService(new JwtService(), db);
const auth = new AuthService(db, new PasswordService(), tokens, audit, outbox);
const social = new SocialSignInService(db, verifier, auth, tokens, audit);

const created = new Set<string>();
const CONTEXT = { ipAddress: '203.0.113.7', userAgent: 'SakhninApp/1.0 (integration)' };
const STRANGER_PASSWORD = 'Somebody-Elses-Password-2026';

afterAll(async () => {
  // Identities, sessions, profile, preferences and roles all go with the user by cascade.
  await prisma.user.deleteMany({ where: { id: { in: [...created] } } });
  await closeDatabase();
});

/** A Google sign-in nobody has seen before, and the token that stands for it. */
function googleSignIn(overrides: Partial<SocialIdentity> = {}) {
  const tag = randomUUID();
  const identity: SocialIdentity = {
    provider: 'google',
    providerUserId: `google-${tag}`,
    firebaseUid: `firebase-${tag}`,
    signInProvider: 'google.com',
    email: `social-probe-${tag}@sakhnin.test`,
    emailVerified: true,
    phoneNumber: null,
    ...overrides,
  };
  const idToken = `test-token-${tag}`;
  issued.set(idToken, identity);
  return { idToken, identity };
}

function subjectOf(accessToken: string): string {
  const [, payload = ''] = accessToken.split('.');
  return (JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string }).sub;
}

async function signIn(idToken: string, locale?: 'ar' | 'he' | 'en') {
  const pair = await social.signIn({ idToken, ...(locale ? { locale } : {}) }, CONTEXT);
  const userId = subjectOf(pair.accessToken);
  created.add(userId);
  return { pair, userId };
}

/** An account registered the ordinary way, with a password. Unverified unless asked. */
async function registered(
  email: string,
  {
    verified,
    displayName,
    locale = 'ar',
  }: { verified: boolean; displayName?: string; locale?: 'ar' | 'he' | 'en' },
) {
  await auth.register({
    email,
    password: STRANGER_PASSWORD,
    locale,
    ...(displayName ? { displayName } : {}),
  });
  const user = await prisma.user.update({
    where: { email },
    data: verified ? { emailVerifiedAt: new Date() } : {},
    select: { id: true, passwordHash: true },
  });
  created.add(user.id);
  return user;
}

/**
 * Open a few connections before a race, so the racers really can run side by side.
 *
 * Opening one can take seconds — on Windows, `localhost` is tried over IPv6 first — and an
 * interactive transaction waits only two for a connection, so on a cold pool a race turns into
 * a queue, or into a transaction that never starts. `pg_sleep` keeps each query busy long
 * enough that they cannot all share one connection.
 */
async function warmPool(): Promise<void> {
  await Promise.all(
    Array.from({ length: 6 }, () => prisma.$queryRaw`SELECT pg_sleep(0.05)::text AS slept`),
  );
}

/**
 * Whether a sign-in is waiting on the account lock `link` takes, asked of Postgres itself for
 * up to three seconds. True is the proof that two sign-ins really did meet at the lock.
 */
async function signInQueuedOnTheLock(): Promise<boolean> {
  for (let poll = 0; poll < 30; poll += 1) {
    const rows = await prisma.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE wait_event_type = 'Lock'
        AND query LIKE '%FROM users WHERE id = %FOR NO KEY UPDATE%'
        AND pid <> pg_backend_pid()`;
    if ((rows[0]?.waiting ?? 0) > 0) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

/** The identity links audited for one account, in order. Registering it audits too. */
function linksAuditedFor(userId: string): AuditEntry[] {
  return audits.filter(
    (entry) => entry.entityId === userId && entry.action === 'user.identity_linked',
  );
}

function tookAccountBack(entry: AuditEntry): boolean {
  return (
    (entry.afterState as { passwordCleared?: boolean } | undefined)?.passwordCleared === true
  );
}

describe('a first sign-in', () => {
  it('creates a verified supporter account with its identity, role and session', async () => {
    const { idToken, identity } = googleSignIn();

    const { pair, userId } = await signIn(idToken, 'he');

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        authIdentities: true,
        roles: { include: { role: true } },
        profile: true,
        notificationPreferences: true,
        sessions: true,
      },
    });
    expect(user.email).toBe(identity.email);
    expect(user.emailVerifiedAt).not.toBeNull();
    expect(user.passwordHash).toBeNull();
    expect(user.preferredLocale).toBe('he');
    expect(user.lastLoginAt).not.toBeNull();
    expect(user.roles.map((r) => r.role.key)).toEqual(['fan']);
    expect(user.profile?.displayName).toBeNull();
    expect(user.notificationPreferences).not.toBeNull();
    expect(user.authIdentities).toMatchObject([
      {
        provider: 'google',
        providerUserId: identity.providerUserId,
        firebaseUid: identity.firebaseUid,
        providerMetadata: { signInProvider: 'google.com', emailVerified: true },
      },
    ]);
    // The session carries the device context, exactly as a password login's does.
    expect(user.sessions).toHaveLength(1);
    expect(user.sessions[0]).toMatchObject({
      ipAddress: CONTEXT.ipAddress,
      userAgent: CONTEXT.userAgent,
      revokedAt: null,
    });

    // And it is an ordinary session from here on: it refreshes like any other.
    await expect(auth.refresh(pair.refreshToken)).resolves.toMatchObject({
      accessToken: expect.any(String),
    });
  });

  it('signs the same person into the same account the next time', async () => {
    const { idToken } = googleSignIn();

    const first = await signIn(idToken);
    const second = await signIn(idToken);

    expect(second.userId).toBe(first.userId);
    expect(await prisma.authIdentity.count({ where: { userId: first.userId } })).toBe(1);
    expect(
      await prisma.userSession.count({ where: { userId: first.userId, revokedAt: null } }),
    ).toBe(2);
  });

  it('accepts a phone-only account, which the identifier check allows', async () => {
    const phone = `+9725${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
    const { idToken } = googleSignIn({
      email: null,
      emailVerified: false,
      phoneNumber: phone,
    });

    const { userId } = await signIn(idToken);

    expect(await prisma.user.findUniqueOrThrow({ where: { id: userId } })).toMatchObject({
      email: null,
      phone,
    });
  });
});

describe('an existing account with the same address', () => {
  it('is linked when verified, matching the address regardless of case', async () => {
    const tag = randomUUID();
    const existing = await registered(`Social-Probe-${tag}@Sakhnin.test`, { verified: true });
    const { idToken } = googleSignIn({ email: `social-probe-${tag}@sakhnin.test` });

    const { userId } = await signIn(idToken);

    expect(userId).toBe(existing.id);
    // The owner's password is theirs and stays: both ways in now work.
    const after = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
    expect(after.passwordHash).toBe(existing.passwordHash);
    await expect(
      auth.login({ email: `Social-Probe-${tag}@Sakhnin.test`, password: STRANGER_PASSWORD }),
    ).resolves.toBeTruthy();
  });

  it('is taken back from a stranger who registered the address first', async () => {
    const email = `social-probe-${randomUUID()}@sakhnin.test`;
    const squatted = await registered(email, {
      verified: false,
      displayName: 'Not the owner',
      locale: 'he',
    });
    // A session opened before the owner arrives: the foothold the takeover relies on.
    await tokens.issueForLogin(squatted.id, {});
    const { idToken } = googleSignIn({ email });

    const { userId } = await signIn(idToken, 'en');

    expect(userId).toBe(squatted.id);
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: squatted.id },
      include: { sessions: true, authIdentities: true, profile: true },
    });
    expect(after.passwordHash).toBeNull();
    expect(after.emailVerifiedAt).not.toBeNull();
    expect(after.emailVerificationTokenHash).toBeNull();
    expect(after.authIdentities).toHaveLength(1);
    // The stranger's public name and language go with the password: the owner is left with
    // what a new account of their own would have.
    expect(after.profile?.displayName).toBeNull();
    expect(after.preferredLocale).toBe('en');
    expect(linksAuditedFor(squatted.id)).toMatchObject([
      {
        action: 'user.identity_linked',
        beforeState: { preferredLocale: 'he' },
        afterState: { passwordCleared: true, displayNameCleared: true, preferredLocale: 'en' },
      },
    ]);

    const revoked = after.sessions.filter((s) => s.revokedAt);
    const live = after.sessions.filter((s) => !s.revokedAt);
    expect(revoked).toHaveLength(1);
    expect(revoked[0]?.revokedReason).toBe('social sign-in verified the address');
    // Only the owner's own, issued after the revocation.
    expect(live).toHaveLength(1);

    // Had the password survived, verifying the address would have switched it on.
    await expect(auth.login({ email, password: STRANGER_PASSWORD })).rejects.toThrow();
  });
});

describe('the legacy bridge', () => {
  it('finds an account by Firebase uid and records the identity it was missing', async () => {
    const tag = randomUUID();
    const legacy = await prisma.user.create({
      data: {
        id: randomUUID(),
        email: `social-probe-legacy-${tag}@sakhnin.test`,
        emailVerifiedAt: new Date(),
        authIdentities: {
          create: {
            id: randomUUID(),
            provider: 'apple',
            providerUserId: `legacy-${tag}`,
            firebaseUid: `firebase-${tag}`,
          },
        },
      },
    });
    created.add(legacy.id);
    // Same Firebase user, a different address: only the uid can connect the two.
    const { idToken, identity } = googleSignIn({
      firebaseUid: `firebase-${tag}`,
      email: `social-probe-elsewhere-${tag}@sakhnin.test`,
    });

    const { userId } = await signIn(idToken);

    expect(userId).toBe(legacy.id);
    expect(
      await prisma.authIdentity.findUnique({
        where: {
          provider_providerUserId: {
            provider: 'google',
            providerUserId: identity.providerUserId,
          },
        },
      }),
    ).toMatchObject({ userId: legacy.id, firebaseUid: `firebase-${tag}` });
  });
});

describe('a double-tapped button', () => {
  it('ends in one account, not a 500', async () => {
    const { idToken, identity } = googleSignIn();

    const [a, b] = await Promise.all([signIn(idToken), signIn(idToken)]);

    expect(a.userId).toBe(b.userId);
    expect(await prisma.user.count({ where: { email: identity.email ?? '' } })).toBe(1);
    expect(
      await prisma.authIdentity.count({ where: { providerUserId: identity.providerUserId } }),
    ).toBe(1);
  });
});

describe('two sign-ins taking the same account back at once', () => {
  /**
   * A stranger's unverified account, with a session, and the verification link registration
   * left outstanding: clearing that link is the write that used to deadlock.
   */
  async function squattedAccount() {
    const email = `social-probe-${randomUUID()}@sakhnin.test`;
    const squatted = await registered(email, {
      verified: false,
      displayName: 'Not the owner',
    });
    await tokens.issueForLogin(squatted.id, {});
    return { email, squatted };
  }

  /**
   * Both sign-ins at once, with the first to reach its audit write — necessarily the one
   * holding the account lock — kept there until Postgres shows the other queued behind it.
   */
  async function race(first: string, second: string) {
    await warmPool();
    let queued = false;
    beforeNextAudit = async () => {
      queued = await signInQueuedOnTheLock();
    };
    const [a, b] = await Promise.all([signIn(first), signIn(second)]);
    return { a, b, queued };
  }

  it('Google and Apple vouching for the address take it back once, and both sign in', async () => {
    const { email, squatted } = await squattedAccount();
    const google = googleSignIn({ email });
    const apple = googleSignIn({
      provider: 'apple',
      signInProvider: 'apple.com',
      providerUserId: `apple-${randomUUID()}`,
      email,
    });

    // This pairing used to deadlock in Postgres, and one of the two answered 500.
    const { a, b, queued } = await race(google.idToken, apple.idToken);

    expect(queued).toBe(true);
    expect(a.userId).toBe(squatted.id);
    expect(b.userId).toBe(squatted.id);
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: squatted.id },
      include: { sessions: true, authIdentities: true, profile: true },
    });
    expect(after.passwordHash).toBeNull();
    expect(after.emailVerifiedAt).not.toBeNull();
    expect(after.profile?.displayName).toBeNull();
    expect(after.authIdentities.map((i) => i.provider).sort()).toEqual(['apple', 'google']);

    // Taken back by whichever got the lock; linked plainly by the other, which found the
    // address verified when its turn came.
    const linked = linksAuditedFor(squatted.id);
    expect(linked).toHaveLength(2);
    expect(linked.filter(tookAccountBack)).toHaveLength(1);
    // The stranger's session is revoked; neither owner's session revoked the other's.
    expect(after.sessions.filter((s) => s.revokedAt)).toHaveLength(1);
    expect(after.sessions.filter((s) => !s.revokedAt)).toHaveLength(2);
  });

  it('a double tap lands both in the account, which is taken back once', async () => {
    const { email, squatted } = await squattedAccount();
    const { idToken, identity } = googleSignIn({ email });

    // The second finds the identity already linked when the lock is granted: no unique
    // violation, nothing written twice.
    const { a, b, queued } = await race(idToken, idToken);

    expect(queued).toBe(true);
    expect(a.userId).toBe(squatted.id);
    expect(b.userId).toBe(squatted.id);
    expect(
      await prisma.authIdentity.count({ where: { providerUserId: identity.providerUserId } }),
    ).toBe(1);
    expect(linksAuditedFor(squatted.id).filter(tookAccountBack)).toHaveLength(1);
    expect(linksAuditedFor(squatted.id)).toHaveLength(1);
    expect(
      await prisma.userSession.count({ where: { userId: squatted.id, revokedAt: null } }),
    ).toBe(2);
  });
});
