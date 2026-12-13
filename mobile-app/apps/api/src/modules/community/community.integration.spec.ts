import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { CommunityService } from './community.service';
import { ModerationService } from './moderation.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import type { FeatureFlagService } from '@/shared/flags/feature-flag.service';
import { MediaService } from '../media/media.service';
import type { StorageService } from '../media/storage.service';

/**
 * The community, against a real database.
 *
 * The plan makes moderation a launch gate rather than a follow-up, so these tests are mostly
 * about the moderation side: that a takedown carries a reason, that a report cannot be
 * multiplied by one determined person, that two moderators cannot produce two overlapping
 * suspensions, and that the record of what was done cannot be edited afterwards.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const db = prisma as unknown as PrismaService;

/** Everything on. The "off" behaviour has its own describe block below. */
const flagsOn = { isEnabled: () => Promise.resolve(true) } as unknown as FeatureFlagService;

const media = new MediaService(
  db,
  {
    signedDownloadUrl: (key: string) => Promise.resolve(`https://storage.test/${key}`),
  } as unknown as StorageService,
  audit,
);
const community = (flags: FeatureFlagService = flagsOn) =>
  new CommunityService(db, flags, media);
const moderation = () => new ModerationService(db, audit);

const users: string[] = [];
const posts: string[] = [];
const words: string[] = [];

afterAll(async () => {
  // Moderation events are append-only, so anything they point at cannot be cascaded away.
  // The FK is SET NULL rather than CASCADE for exactly this reason: the record survives the
  // content, which is the point of keeping it.
  if (posts.length) {
    await prisma.contentReport.deleteMany({ where: { postId: { in: posts } } });
    await prisma.postLike.deleteMany({ where: { postId: { in: posts } } });
    await prisma.comment.deleteMany({ where: { postId: { in: posts } } });
    await prisma.post.deleteMany({ where: { id: { in: posts } } });
  }
  if (users.length) {
    await prisma.communitySuspension.deleteMany({ where: { userId: { in: users } } });
    await prisma.userBlock.deleteMany({
      where: { OR: [{ blockerId: { in: users } }, { blockedId: { in: users } }] },
    });
    await prisma.contentReport.deleteMany({ where: { reporterId: { in: users } } });
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  if (words.length) await prisma.blockedWord.deleteMany({ where: { word: { in: words } } });
  await closeDatabase();
});

async function supporter(verified = true): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `community-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$x',
      ...(verified ? { emailVerifiedAt: new Date() } : {}),
      profile: { create: { id: randomUUID(), displayName: `Probe ${id.slice(0, 6)}` } },
    },
  });
  users.push(id);
  return id;
}

/** A post written far enough in the past that the rate limit is not in play. */
async function post(authorId: string, body = 'What a goal'): Promise<string> {
  const result = await community().createPost(
    authorId,
    body,
    {},
    new Date(Date.now() + posts.length * 60_000),
  );
  posts.push(result.id);
  return result.id;
}

let svc: CommunityService;
beforeEach(() => {
  svc = community();
});

describe('the feature flag', () => {
  const off = { isEnabled: () => Promise.resolve(false) } as unknown as FeatureFlagService;

  it('makes the whole community answer as if it does not exist', async () => {
    // 404 rather than 403. There is nothing here to be refused access to, and 403 would tell
    // somebody the club is building one.
    await expect(community(off).feed(null)).rejects.toThrow(/not found|Community/i);
  });

  it('lets reading work while posting is closed', async () => {
    // The club can open a read-only feed on a weekend when one moderator is on the rota,
    // which is what a careful launch actually looks like.
    const readOnly = {
      isEnabled: (key: string) => Promise.resolve(key === 'community.enabled'),
    } as unknown as FeatureFlagService;
    const author = await supporter();

    await expect(community(readOnly).feed(null)).resolves.toBeTruthy();
    await expect(community(readOnly).createPost(author, 'Hello')).rejects.toThrow(/not open/i);
  });
});

describe('posting', () => {
  it('publishes a post', async () => {
    const author = await supporter();

    const id = await post(author, 'Great win tonight');

    const row = await prisma.post.findUnique({ where: { id } });
    expect(row?.status).toBe('visible');
  });

  it('turns away an unverified account', async () => {
    // A community feed is exactly what bulk registration targets, and an unverified address
    // is not a person yet — the same rule the polls use.
    const unverified = await supporter(false);

    await expect(svc.createPost(unverified, 'Hello')).rejects.toThrow(/Confirm your email/i);
  });

  it('refuses a second post in the same breath', async () => {
    const author = await supporter();
    const now = new Date();
    await svc.createPost(author, 'One', {}, now);

    await expect(
      svc.createPost(author, 'Two', {}, new Date(now.getTime() + 1000)),
    ).rejects.toThrow(/Wait/i);
  });

  it('refuses the same words twice', async () => {
    // Changing the punctuation does not help: the fingerprint is over normalised text,
    // which is exactly what somebody spamming a match thread tries next.
    const author = await supporter();
    const now = new Date();
    await svc.createPost(author, 'Come on you reds', {}, now);

    await expect(
      svc.createPost(author, 'come on you reds!!!', {}, new Date(now.getTime() + 60_000)),
    ).rejects.toThrow(/already posted/i);
  });

  it('refuses a post that trips the blocked list, without naming the word', async () => {
    // Naming it turns the filter into a lookup table for getting past it.
    const word = `probeblocked${randomUUID().slice(0, 6)}`;
    await prisma.blockedWord.create({
      data: { id: randomUUID(), word, severity: 'block' },
    });
    words.push(word);
    const author = await supporter();

    const error = await svc
      .createPost(author, `this contains ${word} in it`)
      .catch((e: Error) => e);

    expect((error as Error).message).toMatch(/community guidelines/i);
    expect((error as Error).message).not.toContain(word);
  });

  it('publishes a flagged post and queues it, without telling the author', async () => {
    // Being told would tell them what to change.
    const word = `probeflagged${randomUUID().slice(0, 6)}`;
    await prisma.blockedWord.create({ data: { id: randomUUID(), word, severity: 'flag' } });
    words.push(word);
    const author = await supporter();

    const result = await svc.createPost(author, `mildly ${word} here`);
    posts.push(result.id);

    expect(result.flagged).toBe(true);
    const row = await prisma.post.findUnique({ where: { id: result.id } });
    expect(row?.status).toBe('visible');
    expect(row?.reportCount).toBe(1);
  });
});

describe('blocking', () => {
  it('hides them from me and me from them', async () => {
    // A block that works one way is one somebody can watch you through.
    const me = await supporter();
    const them = await supporter();
    const theirPost = await post(them, 'Something I do not want to see');
    const myPost = await post(me, 'Something they should not see either');

    await svc.block(me, them);

    const myFeed = await svc.feed(me);
    const theirFeed = await svc.feed(them);

    expect(myFeed.posts.map((p) => p.id)).not.toContain(theirPost);
    expect(theirFeed.posts.map((p) => p.id)).not.toContain(myPost);
  });

  it('refuses to let somebody block themselves', async () => {
    // An empty feed nobody can explain. The database says the same thing.
    const me = await supporter();

    await expect(svc.block(me, me)).rejects.toThrow(/yourself/i);
  });
});

describe('reports', () => {
  it('counts one supporter once, however many times they report', async () => {
    // Otherwise a small group decides what a moderator sees first.
    const author = await supporter();
    const reporter = await supporter();
    const id = await post(author, 'Something reportable');

    await svc.report(reporter, { postId: id }, 'spam');
    await svc.report(reporter, { postId: id }, 'abuse');
    await svc.report(reporter, { postId: id }, 'hate');

    const row = await prisma.post.findUnique({ where: { id } });
    expect(row?.reportCount).toBe(1);
    expect(await prisma.contentReport.count({ where: { postId: id } })).toBe(1);
  });

  it('answers a repeat report as success', async () => {
    // Telling somebody their report did not count invites them to find another way to
    // report it again.
    const author = await supporter();
    const reporter = await supporter();
    const id = await post(author, 'Something else reportable');
    await svc.report(reporter, { postId: id }, 'spam');

    await expect(svc.report(reporter, { postId: id }, 'spam')).resolves.toEqual({ ok: true });
  });
});

describe('moderation', () => {
  it('refuses a takedown with no reason', async () => {
    // The database says the same thing: ck_posts_hidden_reason. This says it in a sentence,
    // before the constraint has to.
    const author = await supporter();
    const moderator = await supporter();
    const id = await post(author, 'Something to hide');

    await expect(moderation().act(moderator, { postId: id }, 'hide', '  ')).rejects.toThrow(
      /Say why/i,
    );
  });

  it('hides a post and closes every open report about it', async () => {
    // A moderator who hides a post and then finds it still in the queue will hide it again,
    // and the second action is noise in the record that matters.
    const author = await supporter();
    const moderator = await supporter();
    const one = await supporter();
    const two = await supporter();
    const id = await post(author, 'Something to take down');
    await svc.report(one, { postId: id }, 'abuse');
    await svc.report(two, { postId: id }, 'abuse');

    await moderation().act(moderator, { postId: id }, 'hide', 'Abusive language');

    const row = await prisma.post.findUnique({ where: { id } });
    expect(row?.status).toBe('hidden');
    expect(row?.hiddenReason).toBe('Abusive language');
    expect(await prisma.contentReport.count({ where: { postId: id, status: 'open' } })).toBe(
      0,
    );
  });

  it('leaves a hidden post visible to its author, and says why', async () => {
    // Making it vanish teaches nobody anything and produces a support ticket instead of a
    // lesson.
    const author = await supporter();
    const moderator = await supporter();
    const id = await post(author, 'Something hidden but mine');
    await moderation().act(moderator, { postId: id }, 'hide', 'Off topic');

    const seenByAuthor = await svc.post(id, author);
    expect(seenByAuthor.hidden).toBe(true);
    expect(seenByAuthor.hiddenReason).toBe('Off topic');

    // And gone from everybody else's feed.
    const other = await supporter();
    const feed = await svc.feed(other);
    expect(feed.posts.map((p) => p.id)).not.toContain(id);
  });

  it('restores a post and clears the reason', async () => {
    // The old reason no longer describes the state, and leaving it there would show a
    // restored post carrying the grounds it was taken down on.
    const author = await supporter();
    const moderator = await supporter();
    const id = await post(author, 'Something restored');
    await moderation().act(moderator, { postId: id }, 'hide', 'Mistake');

    await moderation().act(moderator, { postId: id }, 'restore', 'Reviewed, nothing wrong');

    const row = await prisma.post.findUnique({ where: { id } });
    expect(row?.status).toBe('visible');
    expect(row?.hiddenReason).toBeNull();
  });

  it('leaves the supporter able to delete their own post afterwards', async () => {
    // The moderation record must not become a reason a supporter cannot remove their own
    // words. `moderation_events.post_id` used to be a foreign key with ON DELETE SET NULL —
    // and SET NULL is an UPDATE, which the append-only trigger refuses. Deleting a post that
    // had ever been looked at failed with "moderation_events is append-only", a true sentence
    // about the wrong subject. It is a plain column now: the record outlives the content,
    // which is the point of keeping it.
    const author = await supporter();
    const moderator = await supporter();
    const id = await post(author, 'Something moderated then withdrawn');
    await moderation().act(moderator, { postId: id }, 'hide', 'Under review');

    await expect(svc.deleteOwnPost(author, id)).resolves.toEqual({ ok: true });

    // And the decision is still on the record, pointing at a row that no longer exists.
    const event = await prisma.moderationEvent.findFirst({ where: { postId: id } });
    expect(event?.reason).toBe('Under review');
  });

  it('cannot have its record edited afterwards', async () => {
    // This is the record that answers "who took this down and on what grounds" weeks later,
    // in front of somebody who disagrees with it.
    const author = await supporter();
    const moderator = await supporter();
    const id = await post(author, 'Something with a record');
    await moderation().act(moderator, { postId: id }, 'hide', 'Original reason');

    const event = await prisma.moderationEvent.findFirst({ where: { postId: id } });

    await expect(
      prisma.moderationEvent.update({
        where: { id: event!.id },
        data: { reason: 'A different reason' },
      }),
    ).rejects.toThrow(/append-only/i);
  });
});

describe('suspension', () => {
  it('stops somebody posting without touching their account', async () => {
    // Suspending the account would also stop them buying a ticket, which is a heavier
    // decision than stopping them commenting.
    const supporterId = await supporter();
    const moderator = await supporter();

    await moderation().suspend(moderator, supporterId, 'Repeated abuse', 7);

    await expect(svc.createPost(supporterId, 'Trying again')).rejects.toThrow(
      /cannot post until/i,
    );
    const user = await prisma.user.findUnique({ where: { id: supporterId } });
    expect(user?.status).toBe('active');
  });

  it('refuses a second overlapping suspension', async () => {
    // Two moderators acting on the same report would otherwise produce two, and lifting one
    // leaves the other — which reads to the supporter as a ban nobody will admit to.
    const supporterId = await supporter();
    const one = await supporter();
    const two = await supporter();
    await moderation().suspend(one, supporterId, 'First decision', 7);

    await expect(
      moderation().suspend(two, supporterId, 'Second decision', 30),
    ).rejects.toThrow(/already suspended/i);
  });

  it('lets somebody post again once it is lifted', async () => {
    const supporterId = await supporter();
    const moderator = await supporter();
    await moderation().suspend(moderator, supporterId, 'A mistake', 7);

    await moderation().liftSuspension(moderator, supporterId, 'Reviewed on appeal');

    await expect(svc.createPost(supporterId, 'Back again')).resolves.toBeTruthy();
  });

  it('stops applying when it expires, without anyone lifting it', async () => {
    // Writing a lift nobody asked for would put a moderator's name on a decision they did
    // not make.
    const supporterId = await supporter();
    const moderator = await supporter();
    await moderation().suspend(moderator, supporterId, 'Short suspension', 1);

    const afterwards = new Date(Date.now() + 2 * 86_400_000);
    await expect(
      svc.createPost(supporterId, 'After it expired', {}, afterwards),
    ).resolves.toBeTruthy();

    const row = await prisma.communitySuspension.findFirst({ where: { userId: supporterId } });
    expect(row?.liftedAt).toBeNull();
  });

  it('refuses a suspension with no reason', async () => {
    const supporterId = await supporter();
    const moderator = await supporter();

    await expect(moderation().suspend(moderator, supporterId, 'x', 7)).rejects.toThrow(
      /Say why/i,
    );
  });
});

describe('comments', () => {
  it('nests one level and refuses the second', async () => {
    // A thread that nests without limit is unreadable on a phone and unmoderatable at any
    // depth: hiding a comment forty levels down leaves the forty above it referring to
    // something nobody can see.
    const author = await supporter();
    const id = await post(author, 'A post with comments');
    const commenter = await supporter();

    const first = await svc.comment(commenter, id, 'A comment');
    const reply = await svc.comment(await supporter(), id, 'A reply', first.id);

    await expect(
      svc.comment(await supporter(), id, 'A reply to a reply', reply.id),
    ).rejects.toThrow(/one level|reply to the comment/i);
  });

  it('keeps the count on the post in step', async () => {
    // A feed showing "3 comments" over two is a feed nobody trusts.
    const author = await supporter();
    const id = await post(author, 'A post being counted');

    await svc.comment(await supporter(), id, 'One');
    await svc.comment(await supporter(), id, 'Two');

    const row = await prisma.post.findUnique({ where: { id } });
    expect(row?.commentCount).toBe(2);
  });
});

describe('likes', () => {
  it('toggles, and keeps the count in step', async () => {
    const author = await supporter();
    const id = await post(author, 'A post to like');
    const liker = await supporter();

    const on = await svc.toggleLike(liker, id);
    expect(on).toEqual({ liked: true, count: 1 });

    const off = await svc.toggleLike(liker, id);
    expect(off).toEqual({ liked: false, count: 0 });
  });

  it('counts one supporter once', async () => {
    const author = await supporter();
    const id = await post(author, 'A post liked twice');
    const liker = await supporter();

    await svc.toggleLike(liker, id);
    await svc.toggleLike(liker, id);
    await svc.toggleLike(liker, id);

    const row = await prisma.post.findUnique({ where: { id } });
    expect(row?.likeCount).toBe(1);
  });
});

describe('the queue', () => {
  it('puts the most-reported first', async () => {
    const author = await supporter();
    const quiet = await post(author, 'Only one person minded this');
    const loud = await post(author, 'Several people minded this');

    await svc.report(await supporter(), { postId: quiet }, 'spam');
    for (let i = 0; i < 3; i += 1) {
      await svc.report(await supporter(), { postId: loud }, 'abuse');
    }

    const queue = await moderation().queue();
    const ours = queue.filter((q) => q.contentId === loud || q.contentId === quiet);

    expect(ours[0]?.contentId).toBe(loud);
  });

  it('carries how often the author has been actioned before', async () => {
    // Context, not a verdict — but a moderator seeing a fourth offence should know it is a
    // fourth.
    const author = await supporter();
    const moderator = await supporter();
    const first = await post(author, 'A first offence');
    await moderation().act(moderator, { postId: first }, 'hide', 'Abusive');

    const second = await post(author, 'A second offence');
    await svc.report(await supporter(), { postId: second }, 'abuse');

    const queue = await moderation().queue();
    const item = queue.find((q) => q.contentId === second);

    expect(item?.priorActions).toBeGreaterThanOrEqual(1);
  });
});
