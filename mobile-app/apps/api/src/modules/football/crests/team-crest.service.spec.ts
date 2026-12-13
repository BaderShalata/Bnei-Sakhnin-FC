import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { StorageService } from '../../media/storage.service';
import { CREST_MAX_BYTES, hostedCrestPath } from './crest';
import { CrestRejectedError, TeamCrestService } from './team-crest.service';

/**
 * The backend's side of "no app loads a crest from the provider": what it downloads, from
 * where, what it keeps, and when it points a team at the copy.
 */

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const VERSION = createHash('sha256').update(PNG).digest('hex').slice(0, 12);
const LOGO = 'https://media.api-sports.io/football/teams/4495.png';
const A = '01a24cee-f2aa-73b2-9a62-6eb958af23ff';
const B = '01a24cee-f2b9-70b0-984c-0219d7930e38';
const C = '01a24cee-f2c5-748a-b986-b10244c4f316';
const CLUB = '79d2c616-81bf-405d-abe2-12db8a173e56';

interface Row {
  id: string;
  isClub: boolean;
  crestUrl: string | null;
}
type Where = {
  id?: string;
  isClub?: boolean;
  crestUrl?: string | null | { contains: string };
  OR?: Where[];
};

/** Just the team reads and conditional writes the service makes. */
class FakePrisma {
  constructor(readonly rows: Row[]) {}

  private matches(row: Row, where: Where): boolean {
    if (where.id !== undefined && row.id !== where.id) return false;
    if (where.isClub !== undefined && row.isClub !== where.isClub) return false;
    if (where.crestUrl !== undefined) {
      const c = where.crestUrl;
      if (
        c === null
          ? row.crestUrl !== null
          : typeof c === 'string'
            ? row.crestUrl !== c
            : !row.crestUrl?.includes(c.contains)
      ) {
        return false;
      }
    }
    if (where.OR && !where.OR.some((w) => this.matches(row, w))) return false;
    return true;
  }

  team = {
    updateMany: ({ where, data }: { where: Where; data: Partial<Row> }) => {
      const hit = this.rows.filter((r) => this.matches(r, where));
      for (const r of hit) Object.assign(r, data);
      return Promise.resolve({ count: hit.length });
    },
    findMany: ({ where }: { where: Where }) =>
      Promise.resolve(this.rows.filter((r) => this.matches(r, where)).map((r) => ({ ...r }))),
    findUnique: ({ where }: { where: { id: string } }) =>
      Promise.resolve(this.rows.find((r) => r.id === where.id) ?? null),
  };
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

function setup(rows: Row[] = []) {
  const prisma = new FakePrisma(rows);
  const storage = new FakeStorage();
  const service = new TeamCrestService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
  );
  return { prisma, storage, service };
}

const fetchMock = vi.fn<typeof fetch>();

/** The URL a fetch was called with, whichever form it was given in. */
const urlOf = (input: string | URL | Request): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

function answer(
  body: ConstructorParameters<typeof Response>[0],
  init: ResponseInit = {},
): void {
  fetchMock.mockResolvedValue(new Response(body, { status: 200, ...init }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TeamCrestService.host', () => {
  it("downloads once, with no credentials, and keeps the club's copy under the image's hash", async () => {
    const { service, storage } = setup();
    answer(PNG, { headers: { 'content-type': 'image/png' } });

    await expect(service.host(A, LOGO)).resolves.toBe(hostedCrestPath(A, VERSION));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(urlOf(url)).toBe(LOGO);
    expect(init?.redirect).toBe('error');
    const headers = new Headers(init?.headers);
    expect(headers.has('x-apisports-key')).toBe(false);
    expect(headers.has('authorization')).toBe(false);
    expect(storage.objects.get(`crests/${A}/${VERSION}`)).toEqual({
      body: PNG,
      contentType: 'image/png',
    });
  });

  it('never downloads from anywhere but the provider image host', async () => {
    const { service } = setup();
    for (const url of [
      'http://media.api-sports.io/football/teams/4495.png',
      'https://media.api-sports.io.evil.test/x.png',
      'https://10.0.0.5/internal.png',
    ]) {
      await expect(service.host(A, url)).rejects.toBeInstanceOf(CrestRejectedError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses an SVG or HTML answer, whatever its content type says', async () => {
    const { service, storage } = setup();
    answer('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', {
      headers: { 'content-type': 'image/png' },
    });
    await expect(service.host(A, LOGO)).rejects.toThrow(/not a PNG, JPEG, WebP or GIF/);
    answer('<!doctype html><title>Not found</title>');
    await expect(service.host(A, LOGO)).rejects.toThrow(/not a PNG, JPEG, WebP or GIF/);
    expect(storage.objects.size).toBe(0);
  });

  it('refuses an oversized image, declared or streamed', async () => {
    const { service, storage } = setup();
    answer(PNG, { headers: { 'content-length': String(CREST_MAX_BYTES + 1) } });
    await expect(service.host(A, LOGO)).rejects.toThrow(/too large/);

    // No length header at all, and more bytes than the cap.
    const chunk = new Uint8Array(64 * 1024);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent > CREST_MAX_BYTES) return controller.close();
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    answer(stream);
    await expect(service.host(A, LOGO)).rejects.toThrow(/too large/);
    expect(storage.objects.size).toBe(0);
  });

  it('refuses a failed or unreachable download', async () => {
    const { service } = setup();
    answer('missing', { status: 404 });
    await expect(service.host(A, LOGO)).rejects.toThrow(/answered 404/);
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(service.host(A, LOGO)).rejects.toThrow(/unreachable/);
  });
});

describe('TeamCrestService.assign', () => {
  it("points a team at the copy over no crest or the provider's URL, never the club", async () => {
    const rows: Row[] = [
      { id: A, isClub: false, crestUrl: null },
      { id: B, isClub: false, crestUrl: LOGO },
      { id: CLUB, isClub: true, crestUrl: null },
    ];
    const { service } = setup(rows);
    answer(PNG);
    fetchMock.mockImplementation(() => Promise.resolve(new Response(PNG)));

    await expect(service.assign(A, LOGO)).resolves.toBe(hostedCrestPath(A, VERSION));
    await expect(service.assign(B, LOGO)).resolves.toBe(hostedCrestPath(B, VERSION));
    await expect(service.assign(CLUB, LOGO)).resolves.toBeNull();
    expect(rows.map((r) => r.crestUrl)).toEqual([
      hostedCrestPath(A, VERSION),
      hostedCrestPath(B, VERSION),
      null,
    ]);
  });

  it('leaves a crest someone set while the download ran', async () => {
    const rows: Row[] = [{ id: A, isClub: false, crestUrl: null }];
    const { service } = setup(rows);
    fetchMock.mockImplementation(() => {
      rows[0]!.crestUrl = 'https://cdn.sakhnin.test/editor.png';
      return Promise.resolve(new Response(PNG));
    });

    await expect(service.assign(A, LOGO)).resolves.toBeNull();
    expect(rows[0]!.crestUrl).toBe('https://cdn.sakhnin.test/editor.png');
  });
});

describe('TeamCrestService.hostPending', () => {
  it('moves every team off a provider URL, and clears one it will not download from', async () => {
    const rows: Row[] = [
      { id: A, isClub: false, crestUrl: LOGO },
      { id: B, isClub: false, crestUrl: 'https://media-3.api-sports.io/football/teams/1.png' },
      { id: C, isClub: false, crestUrl: 'https://cdn.sakhnin.test/crest.png' },
      { id: CLUB, isClub: true, crestUrl: null },
    ];
    const { service } = setup(rows);
    fetchMock.mockImplementation(() => Promise.resolve(new Response(PNG)));

    await expect(service.hostPending(Date.now() + 10_000)).resolves.toEqual({
      hosted: 1,
      failed: 0,
      cleared: 1,
    });
    expect(rows.map((r) => r.crestUrl)).toEqual([
      hostedCrestPath(A, VERSION),
      null,
      'https://cdn.sakhnin.test/crest.png',
      null,
    ]);
    // Only the allowlisted URL was ever fetched.
    expect(fetchMock.mock.calls.map(([url]) => urlOf(url))).toEqual([LOGO]);
  });

  it('keeps the provider URL for a retry when the download fails, and stops at the deadline', async () => {
    const rows: Row[] = [{ id: A, isClub: false, crestUrl: LOGO }];
    const { service } = setup(rows);
    fetchMock.mockResolvedValue(new Response('busy', { status: 503 }));

    await expect(service.hostPending(Date.now() + 10_000)).resolves.toEqual({
      hosted: 0,
      failed: 1,
      cleared: 0,
    });
    expect(rows[0]!.crestUrl).toBe(LOGO);

    fetchMock.mockClear();
    await expect(service.hostPending(Date.now() - 1)).resolves.toEqual({
      hosted: 0,
      failed: 0,
      cleared: 0,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('TeamCrestService.read', () => {
  it("serves the team's current copy, from memory after the first read", async () => {
    const rows: Row[] = [{ id: A, isClub: false, crestUrl: null }];
    const { service, storage } = setup(rows);
    fetchMock.mockImplementation(() => Promise.resolve(new Response(PNG)));
    await service.assign(A, LOGO);

    await expect(service.read(A)).resolves.toEqual({
      version: VERSION,
      body: PNG,
      contentType: 'image/png',
    });
    await service.read(A);
    expect(storage.gets).toBe(1);
  });

  it('has nothing for a provider URL, another crest, no crest or a junk id', async () => {
    const rows: Row[] = [
      { id: A, isClub: false, crestUrl: LOGO },
      { id: B, isClub: false, crestUrl: 'https://cdn.sakhnin.test/crest.png' },
      { id: C, isClub: false, crestUrl: null },
    ];
    const { service, storage } = setup(rows);
    for (const id of [A, B, C, 'not-a-uuid', '../../etc/passwd']) {
      await expect(service.read(id), id).resolves.toBeNull();
    }
    expect(storage.gets).toBe(0);
  });
});
