import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { MediaSweeper } from './media.sweeper';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { StorageService } from './storage.service';

/**
 * The sweeper, against a real database.
 *
 * Storage is a stub here rather than the local Silo, because the property under test is the
 * *ordering* — the row survives when the object cannot be deleted — and the only way to
 * exercise that against real storage is to break storage.
 */
class FakeStorage {
  readonly deleted: string[] = [];
  failOn: string | null = null;

  delete(key: string): Promise<boolean> {
    if (key === this.failOn) return Promise.resolve(false);
    this.deleted.push(key);
    return Promise.resolve(true);
  }
}

const PREFIX = 'sweeper-test/';

/**
 * Rows are created inside the grace period and judged with a clock the test moves forward.
 *
 * A row that is genuinely abandoned is due *now*, so the sweeper running inside a
 * development API on the same database would remove it mid-test — and "keeps the row when
 * the object cannot be deleted" would fail intermittently for a reason that looks like
 * nothing. `sweep` takes an injectable `now` precisely so the test can be the only thing
 * that considers a row due.
 */
const LATER = () => new Date(Date.now() + 60 * 60 * 1000);

async function pending(ageMinutes: number): Promise<{ id: string; key: string }> {
  const id = randomUUID();
  const key = `${PREFIX}${id}.png`;
  await prisma.mediaAsset.create({
    data: {
      id,
      storageKey: key,
      status: 'pending',
      declaredMimeType: 'image/png',
      createdAt: new Date(Date.now() - ageMinutes * 60 * 1000),
    },
  });
  return { id, key };
}

function sweeper(storage: FakeStorage): MediaSweeper {
  return new MediaSweeper(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
  );
}

afterAll(async () => {
  await prisma.mediaAsset.deleteMany({ where: { storageKey: { startsWith: PREFIX } } });
  await closeDatabase();
});

describe('media sweeper (integration)', () => {
  beforeEach(async () => {
    await prisma.mediaAsset.deleteMany({ where: { storageKey: { startsWith: PREFIX } } });
  });

  it('removes an upload that was abandoned', async () => {
    const { id, key } = await pending(1);
    const storage = new FakeStorage();

    expect(await sweeper(storage).sweep(LATER())).toBe(1);
    expect(storage.deleted).toContain(key);
    expect(await prisma.mediaAsset.findUnique({ where: { id } })).toBeNull();
  });

  it('leaves an upload that is merely slow', async () => {
    // The presigned URL lasts five minutes; the grace period is fifteen. Anything inside
    // it might still be a client mid-PUT on a bad connection at the stadium.
    const { id } = await pending(5);
    const storage = new FakeStorage();

    // Judged at the real now, where five minutes is still inside the grace period.
    expect(await sweeper(storage).sweep()).toBe(0);
    expect(await prisma.mediaAsset.findUnique({ where: { id } })).not.toBeNull();
    expect(storage.deleted).toEqual([]);
  });

  it('never touches a confirmed upload, however old', async () => {
    // The one that would be catastrophic: sweeping a ready asset removes the cover image
    // from a published article.
    const id = randomUUID();
    const key = `${PREFIX}${id}-ready.png`;
    await prisma.mediaAsset.create({
      data: {
        id,
        storageKey: key,
        status: 'ready',
        declaredMimeType: 'image/png',
        createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000),
      },
    });
    const storage = new FakeStorage();

    expect(await sweeper(storage).sweep(LATER())).toBe(0);
    expect(await prisma.mediaAsset.findUnique({ where: { id } })).not.toBeNull();
  });

  it('keeps the row when the object cannot be deleted', async () => {
    // Storage first, then the row. The other order deletes the only record that the
    // object exists, leaving it in the bucket with nothing pointing at it.
    const { id, key } = await pending(1);
    const storage = new FakeStorage();
    storage.failOn = key;

    expect(await sweeper(storage).sweep(LATER())).toBe(0);
    expect(await prisma.mediaAsset.findUnique({ where: { id } })).not.toBeNull();
  });

  it('one failure does not stop the rest of the pass', async () => {
    const bad = await pending(1);
    const good = await pending(1);
    const storage = new FakeStorage();
    storage.failOn = bad.key;

    expect(await sweeper(storage).sweep(LATER())).toBe(1);
    expect(await prisma.mediaAsset.findUnique({ where: { id: good.id } })).toBeNull();
    expect(await prisma.mediaAsset.findUnique({ where: { id: bad.id } })).not.toBeNull();
  });
});
