import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { StorageService } from '../../media/storage.service';
import { KNOWN_PLACEHOLDERS, PLAYER_PHOTO_MAX_BYTES, playerPhotoSource } from './player-photo';
import { PlayerPhotoRejectedError, PlayerPhotoService } from './player-photo.service';

/**
 * The backend's side of "no app loads a player photo from the provider": what it downloads,
 * from where, what it keeps, and how it tells the provider's silhouette from a photo.
 */

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
/** A distinct image per player: bytes after IEND are ignored by decoders, not by the hash. */
const photoOf = (id: number) => Buffer.concat([PNG, Buffer.from(`player-${id}`)]);
const versionOf = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 12);

interface Row {
  externalRef: string;
  version: string | null;
  checkedAt: Date;
}

/** Just the photo-table reads and writes the service makes. */
class FakePrisma {
  readonly rows = new Map<string, Row>();
  pending: { external_ref: string }[] = [];

  feedPlayerPhoto = {
    findMany: ({ where }: { where: { externalRef: { in: string[] } } }) =>
      Promise.resolve(
        [...this.rows.values()].filter((r) => where.externalRef.in.includes(r.externalRef)),
      ),
    findFirst: ({ where }: { where: { version: string; externalRef: { not: string } } }) =>
      Promise.resolve(
        [...this.rows.values()].find(
          (r) => r.version === where.version && r.externalRef !== where.externalRef.not,
        ) ?? null,
      ),
    findUnique: ({ where }: { where: { externalRef: string } }) =>
      Promise.resolve(this.rows.get(where.externalRef) ?? null),
    upsert: ({
      where,
      create,
      update,
    }: {
      where: { externalRef: string };
      create: Row;
      update: Partial<Row>;
    }) => {
      const row = this.rows.get(where.externalRef);
      if (row) Object.assign(row, update);
      else this.rows.set(where.externalRef, { ...create });
      return Promise.resolve(this.rows.get(where.externalRef));
    },
    updateMany: ({ where, data }: { where: { version: string }; data: Partial<Row> }) => {
      const hit = [...this.rows.values()].filter((r) => r.version === where.version);
      for (const r of hit) Object.assign(r, data);
      return Promise.resolve({ count: hit.length });
    },
  };

  $queryRaw = vi.fn(() => Promise.resolve(this.pending));
}

class FakeStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  gets = 0;
  putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
    return Promise.resolve();
  }
  getObject(key: string): Promise<{ body: Buffer; contentType: string | null } | null> {
    this.gets += 1;
    return Promise.resolve(this.objects.get(key) ?? null);
  }
}

function setup() {
  const prisma = new FakePrisma();
  const storage = new FakeStorage();
  const service = new PlayerPhotoService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
  );
  service.pauseMs = 0;
  return { prisma, storage, service };
}

const fetchMock = vi.fn<typeof fetch>();
const urlOf = (input: string | URL | Request): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
const idIn = (url: string) => Number(/\/players\/(\d+)\.png$/.exec(url)?.[1]);

/** The image host: each player's own photo, unless a test says otherwise. */
function serve(answer: (id: number) => Response = (id) => png(photoOf(id))): void {
  fetchMock.mockImplementation((input) => Promise.resolve(answer(idIn(urlOf(input)))));
}
const png = (bytes: Buffer) =>
  new Response(bytes, { headers: { 'content-type': 'image/png' } });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PlayerPhotoService.host', () => {
  it("downloads once from the image host, with no credentials, and keeps the club's copy", async () => {
    const { service, storage, prisma } = setup();
    serve();

    await expect(service.host(130164)).resolves.toBe('hosted');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(urlOf(url)).toBe(playerPhotoSource(130164));
    expect(init?.redirect).toBe('error');
    const headers = new Headers(init?.headers);
    expect(headers.has('x-apisports-key')).toBe(false);
    expect(headers.has('authorization')).toBe(false);

    const version = versionOf(photoOf(130164));
    expect(storage.objects.get(`player-photos/130164/${version}`)).toEqual({
      body: photoOf(130164),
      contentType: 'image/png',
    });
    expect(prisma.rows.get('api-football:130164')).toMatchObject({ version });
  });

  it("records the provider's silhouette as no photo, and keeps no copy of it", async () => {
    const { service, storage, prisma } = setup();
    const silhouette = photoOf(0);
    // Stand in for the real 5 KB silhouette: the rule is about its hash, not its bytes.
    const hash = createHash('sha256').update(silhouette).digest('hex');
    (KNOWN_PLACEHOLDERS as Set<string>).add(hash);
    try {
      serve(() => png(silhouette));
      await expect(service.host(576929)).resolves.toBe('none');
      expect(storage.objects.size).toBe(0);
      expect(prisma.rows.get('api-football:576929')).toMatchObject({ version: null });
    } finally {
      (KNOWN_PLACEHOLDERS as Set<string>).delete(hash);
    }
  });

  it('takes the same picture for two different players to be a stand-in, not a photo', async () => {
    const { service, prisma } = setup();
    const shared = photoOf(42);
    serve(() => png(shared));

    await expect(service.host(1)).resolves.toBe('hosted');
    await expect(service.host(2)).resolves.toBe('none');
    // The first player's "photo" was the stand-in all along.
    expect(prisma.rows.get('api-football:1')).toMatchObject({ version: null });
    expect(prisma.rows.get('api-football:2')).toMatchObject({ version: null });
  });

  it('records a player the image host has nothing for as having no photo', async () => {
    const { service, storage, prisma } = setup();
    serve(() => new Response('<html>Not Found</html>', { status: 404 }));

    await expect(service.host(999999998)).resolves.toBe('none');
    expect(storage.objects.size).toBe(0);
    expect(prisma.rows.get('api-football:999999998')).toMatchObject({ version: null });
  });

  it('records nothing when the answer is not known yet', async () => {
    const { service, prisma } = setup();
    serve(() => new Response('busy', { status: 503 }));
    await expect(service.host(7)).rejects.toBeInstanceOf(PlayerPhotoRejectedError);

    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(service.host(7)).rejects.toThrow(/unreachable/);

    serve(
      () => new Response('<html>hello</html>', { headers: { 'content-type': 'image/png' } }),
    );
    await expect(service.host(7)).rejects.toThrow(/not a PNG/);
    expect(prisma.rows.size).toBe(0);
  });

  it('refuses an image too large to be a photo, whatever the server declares', async () => {
    const { service } = setup();
    const big = Buffer.concat([PNG, Buffer.alloc(PLAYER_PHOTO_MAX_BYTES)]);
    serve(() => png(big));
    await expect(service.host(8)).rejects.toThrow(/too large/);
  });

  it('never builds a download for an id that is not one', async () => {
    const { service } = setup();
    for (const id of [0, -3, 1.5, Number.NaN]) {
      await expect(service.host(id)).rejects.toBeInstanceOf(PlayerPhotoRejectedError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('PlayerPhotoService.hostMissing', () => {
  it('downloads only players the club has no answer for', async () => {
    const { service, prisma } = setup();
    serve();
    prisma.rows.set('api-football:1', {
      externalRef: 'api-football:1',
      version: 'aaaaaaaaaaaa',
      checkedAt: new Date(),
    });
    prisma.rows.set('api-football:2', {
      externalRef: 'api-football:2',
      version: null,
      checkedAt: new Date(),
    });

    const result = await service.hostMissing([1, 2, 3, 3], Date.now() + 60_000);
    expect(result).toEqual({ hosted: 1, none: 0, failed: 0 });
    expect(fetchMock.mock.calls.map(([u]) => idIn(urlOf(u)))).toEqual([3]);
  });

  it('asks again about a player without a photo after a month', async () => {
    const { service, prisma } = setup();
    serve();
    const longAgo = new Date(Date.now() - PlayerPhotoService.RECHECK_NONE_MS - 1000);
    prisma.rows.set('api-football:2', {
      externalRef: 'api-football:2',
      version: null,
      checkedAt: longAgo,
    });

    await expect(service.hostMissing([2], Date.now() + 60_000)).resolves.toMatchObject({
      hosted: 1,
    });
  });

  it('does not try a failed download again straight away', async () => {
    const { service } = setup();
    serve(() => new Response('busy', { status: 503 }));
    await expect(service.hostMissing([5], Date.now() + 60_000)).resolves.toEqual({
      hosted: 0,
      none: 0,
      failed: 1,
    });
    await service.hostMissing([5], Date.now() + 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops at the deadline and leaves the rest for the next run', async () => {
    const { service } = setup();
    serve();
    const result = await service.hostMissing([1, 2, 3], Date.now() - 1);
    expect(result).toEqual({ hosted: 0, none: 0, failed: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('PlayerPhotoService.hostSoon', () => {
  it("runs after the caller, one run at a time, and never fetches a player's photo twice", async () => {
    const { service } = setup();
    serve();

    service.hostSoon([1, 2, null]);
    service.hostSoon([2, 3, undefined]);
    expect(service.busy).toBe(true);
    // Nothing has been fetched yet: the caller — the import — is not held up.
    expect(fetchMock).not.toHaveBeenCalled();

    await service.settled();
    expect(service.busy).toBe(false);
    expect(fetchMock.mock.calls.map(([u]) => idIn(urlOf(u))).sort()).toEqual([1, 2, 3]);
  });

  it('keeps going after a run fails', async () => {
    const { service, prisma } = setup();
    serve();
    const findMany = vi
      .spyOn(prisma.feedPlayerPhoto, 'findMany')
      .mockRejectedValueOnce(new Error('database restarting'));

    service.hostSoon([1]);
    service.hostSoon([2]);
    await service.settled();
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(prisma.rows.has('api-football:2')).toBe(true);
  });
});

describe('PlayerPhotoService.hostPending', () => {
  it('sweeps up the players in stored lineups that have no answer yet', async () => {
    const { service, prisma } = setup();
    serve();
    prisma.pending = [{ external_ref: 'api-football:11' }, { external_ref: 'not-a-ref' }];

    await expect(service.hostPending(Date.now() + 60_000)).resolves.toEqual({
      hosted: 1,
      none: 0,
      failed: 0,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('PlayerPhotoService.read', () => {
  it("serves the club's copy, from memory after the first time", async () => {
    const { service, storage } = setup();
    serve();
    await service.host(130164);
    const version = versionOf(photoOf(130164));

    for (let i = 0; i < 3; i++) {
      await expect(service.read(130164)).resolves.toEqual({
        version,
        body: photoOf(130164),
        contentType: 'image/png',
      });
    }
    expect(storage.gets).toBe(1);
  });

  it('has nothing for a player without a photo, or an id that is not one', async () => {
    const { service, prisma } = setup();
    prisma.rows.set('api-football:9', {
      externalRef: 'api-football:9',
      version: null,
      checkedAt: new Date(),
    });
    await expect(service.read(9)).resolves.toBeNull();
    await expect(service.read(10)).resolves.toBeNull();
    await expect(service.read(-1)).resolves.toBeNull();
  });

  it('answers only with an image, whatever the bucket holds', async () => {
    const { service, prisma, storage } = setup();
    prisma.rows.set('api-football:9', {
      externalRef: 'api-football:9',
      version: 'aaaaaaaaaaaa',
      checkedAt: new Date(),
    });
    storage.objects.set('player-photos/9/aaaaaaaaaaaa', {
      body: Buffer.from('<svg onload="x()"/>'),
      contentType: 'image/svg+xml',
    });
    await expect(service.read(9)).resolves.toBeNull();
  });
});
