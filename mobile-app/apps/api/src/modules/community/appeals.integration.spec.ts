import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { AppealsService } from './appeals.service';
import { CommunityService } from './community.service';
import { ModerationService } from './moderation.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import type { FeatureFlagService } from '@/shared/flags/feature-flag.service';
import { MediaService } from '../media/media.service';
import type { StorageService } from '../media/storage.service';

/**
 * The appeal workflow, against a real database.
 *
 * The property that matters most: **overturning actually reverses the decision** — the
 * post comes back, the suspension lifts — through the same moderation paths that made it.
 * An appeal marked "overturned" over content that is still down is the one state these
 * tests exist to forbid.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const db = prisma as unknown as PrismaService;
const flagsOn = { isEnabled: () => Promise.resolve(true) } as unknown as FeatureFlagService;
const flagsOff = { isEnabled: () => Promise.resolve(false) } as unknown as FeatureFlagService;

const moderation = () => new ModerationService(db, audit);
const appeals = (flags: FeatureFlagService = flagsOn) =>
  new AppealsService(db, flags, audit, moderation());
const media = new MediaService(
  db,
  {
    signedDownloadUrl: (key: string) => Promise.resolve(`https://storage.test/${key}`),
  } as unknown as StorageService,
  audit,
);
const community = () => new CommunityService(db, flagsOn, media);

const users: string[] = [];
const posts: string[] = [];

afterAll(async () => {
  if (users.length) {
    await prisma.moderationAppeal.deleteMany({ where: { appellantId: { in: users } } });
    await prisma.communitySuspension.deleteMany({ where: { userId: { in: users } } });
  }
  if (posts.length) {
    await prisma.comment.deleteMany({ where: { postId: { in: posts } } });
    await prisma.post.deleteMany({ where: { id: { in: posts } } });
  }
  if (users.length) {
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function supporter(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `appeal-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$x',
      emailVerifiedAt: new Date(),
      profile: { create: { id: randomUUID(), displayName: `Probe ${id.slice(0, 6)}` } },
    },
  });
  users.push(id);
  return id;
}

async function removedPost(
  authorId: string,
  moderatorId: string,
): Promise<{ postId: string; eventId: string }> {
  const result = await community().createPost(
    authorId,
    `Probe post ${randomUUID().slice(0, 8)}`,
    {},
    new Date(Date.now() + posts.length * 60_000),
  );
  posts.push(result.id);
  await moderation().act(moderatorId, { postId: result.id }, 'remove', 'Probe takedown');
  const event = await prisma.moderationEvent.findFirstOrThrow({
    where: { postId: result.id, action: 'remove' },
    orderBy: { createdAt: 'desc' },
  });
  return { postId: result.id, eventId: event.id };
}

describe('filing', () => {
  it('a supporter appeals a decision that targeted them', async () => {
    const [author, moderator] = await Promise.all([supporter(), supporter()]);
    const { eventId } = await removedPost(author, moderator);

    const filed = await appeals().file(
      author,
      eventId,
      'That was a fair comment about the referee.',
    );
    expect(filed.id).toBeTruthy();

    const mine = await appeals().mine(author);
    expect(mine[0]?.appeal?.status).toBe('open');
  });

  it('somebody else cannot appeal it — and cannot learn the decision exists', async () => {
    const [author, moderator, stranger] = await Promise.all([
      supporter(),
      supporter(),
      supporter(),
    ]);
    const { eventId } = await removedPost(author, moderator);

    await expect(
      appeals().file(stranger, eventId, 'This is not even about me but here I am.'),
    ).rejects.toThrow(/not found/i);
  });

  it('one appeal per decision, ever', async () => {
    const [author, moderator] = await Promise.all([supporter(), supporter()]);
    const { eventId } = await removedPost(author, moderator);

    await appeals().file(author, eventId, 'First appeal, in good faith.');
    await expect(
      appeals().file(author, eventId, 'Second appeal, trying again.'),
    ).rejects.toThrow(/already appealed/i);
  });

  it('a switched-off community answers 404, not a hint', async () => {
    const [author, moderator] = await Promise.all([supporter(), supporter()]);
    const { eventId } = await removedPost(author, moderator);

    await expect(
      appeals(flagsOff).file(author, eventId, 'The flag is off but I found the endpoint.'),
    ).rejects.toThrow(/not found/i);
  });
});

describe('deciding', () => {
  it('upholding answers the supporter and changes nothing else', async () => {
    const [author, moderator] = await Promise.all([supporter(), supporter()]);
    const { postId, eventId } = await removedPost(author, moderator);
    const filed = await appeals().file(author, eventId, 'I would like this looked at again.');

    await appeals().decide(moderator, filed.id, 'upheld', 'Reviewed — the rule stands.');

    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId } });
    expect(post.status).toBe('removed');
    const mine = await appeals().mine(author);
    expect(mine[0]?.appeal?.status).toBe('upheld');
    expect(mine[0]?.appeal?.decisionNote).toContain('the rule stands');
  });

  it('overturning a removal actually restores the post', async () => {
    const [author, moderator] = await Promise.all([supporter(), supporter()]);
    const { postId, eventId } = await removedPost(author, moderator);
    const filed = await appeals().file(
      author,
      eventId,
      'The word list caught a false positive.',
    );

    await appeals().decide(moderator, filed.id, 'overturned', 'Agreed — restored.');

    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId } });
    expect(post.status).toBe('visible');
  });

  it('overturning a suspension actually lifts it', async () => {
    const [target, moderator] = await Promise.all([supporter(), supporter()]);
    await moderation().suspend(moderator, target, 'Probe suspension', null);
    const event = await prisma.moderationEvent.findFirstOrThrow({
      where: { targetUserId: target, action: 'suspend' },
      orderBy: { createdAt: 'desc' },
    });
    const filed = await appeals().file(target, event.id, 'I believe this was a mistake.');

    await appeals().decide(moderator, filed.id, 'overturned', 'It was. Sorry.');

    const active = await prisma.communitySuspension.findFirst({
      where: { userId: target, liftedAt: null },
    });
    expect(active).toBeNull();
  });

  it('an answered appeal cannot be answered again', async () => {
    const [author, moderator] = await Promise.all([supporter(), supporter()]);
    const { eventId } = await removedPost(author, moderator);
    const filed = await appeals().file(author, eventId, 'Once should be enough for this.');
    await appeals().decide(moderator, filed.id, 'upheld', 'Answered.');

    await expect(
      appeals().decide(moderator, filed.id, 'overturned', 'Changed my mind.'),
    ).rejects.toThrow(/already been decided/i);
  });
});
