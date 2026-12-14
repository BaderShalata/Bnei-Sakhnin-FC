import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { PrismaService } from '@/shared/database/prisma.service';
import { AllExceptionsFilter } from '@/shared/errors/all-exceptions.filter';
import { ClubSitePhotoService } from '../club-site/club-site-photo.service';
import { TeamCrestService } from '../crests/team-crest.service';
import { FootballController } from '../football.controller';
import { FootballService } from '../football.service';
import { MatchDetailService } from '../match-detail.service';
import { PlayerPhotoService } from '../player-photos/player-photo.service';
import { SquadService } from '../squad.service';
import { StandingsService } from '../standings.service';
import { MatchChangesService } from './match-changes.service';
import { MatchLiveService } from './match-live.service';
import { MatchPageCache } from './match-page-cache';

/**
 * The live connection and the match page over HTTP, as the app meets them: the route, the
 * event stream's wire format, a 404 before any stream, and the page's ETag.
 */
const PREFIX = 'match-live-test-';

let app: INestApplication;
let base: string;
let changes: MatchChangesService;
let matchId: string;
const detail = vi.fn((id: string) => Promise.resolve({ id, events: [], stats: null }));

async function createMatch(status: 'live' | 'finished'): Promise<string> {
  const teams = await prisma.team.findMany({ take: 2, select: { id: true } });
  const season = await prisma.season.findFirst({ select: { id: true } });
  if (teams.length < 2 || !season)
    throw new Error('Need two teams and a season: run the seeds');
  const id = randomUUID();
  await prisma.match.create({
    data: {
      id,
      seasonId: season.id,
      homeTeamId: teams[0]!.id,
      awayTeamId: teams[1]!.id,
      status,
      homeScore: 0,
      awayScore: 0,
      kickoffAt: new Date(),
      venueName: `${PREFIX}${status}`,
    },
  });
  return id;
}

/** Reads the stream until `text` has arrived, or gives up. */
async function readUntil(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  text: string,
  ms = 5_000,
): Promise<string> {
  const decoder = new TextDecoder();
  let seen = '';
  const deadline = Date.now() + ms;
  while (!seen.includes(text)) {
    if (Date.now() > deadline) throw new Error(`Never saw ${JSON.stringify(text)} in ${seen}`);
    const { value, done } = await reader.read();
    if (done) break;
    seen += decoder.decode(value, { stream: true });
  }
  return seen;
}

/**
 * The constructor types Nest injects by, as the compiler records them. Vitest compiles with
 * esbuild, which leaves that metadata out (the same reason the OpenAPI document is emitted
 * from the compiled app), so the test states it.
 */
function declareInjections(): void {
  const paramTypes = (target: object, types: unknown[]) =>
    Reflect.defineMetadata('design:paramtypes', types, target);
  paramTypes(FootballController, [
    FootballService,
    SquadService,
    StandingsService,
    MatchDetailService,
    TeamCrestService,
    PlayerPhotoService,
    ClubSitePhotoService,
    MatchPageCache,
    MatchLiveService,
  ]);
  paramTypes(MatchLiveService, [PrismaService, MatchChangesService]);
  paramTypes(MatchChangesService, [MatchPageCache]);
}

/**
 * The app's revalidation. Cache-Control is set because fetch() would otherwise add
 * "no-cache" to any request carrying If-None-Match, as the Fetch standard says, and Express
 * never answers that with 304; the app's HTTP client adds no such header.
 */
const revalidate = (etag: string) => ({ 'if-none-match': etag, 'cache-control': 'max-age=0' });

describe('GET /football/matches/:id/live and /football/matches/:id', () => {
  beforeAll(async () => {
    declareInjections();
    const moduleRef = await Test.createTestingModule({
      controllers: [FootballController],
      providers: [
        { provide: FootballService, useValue: {} },
        { provide: SquadService, useValue: {} },
        { provide: StandingsService, useValue: {} },
        { provide: MatchDetailService, useValue: { detail } },
        { provide: TeamCrestService, useValue: {} },
        { provide: PlayerPhotoService, useValue: {} },
        { provide: ClubSitePhotoService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
        MatchPageCache,
        MatchChangesService,
        MatchLiveService,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    // As main.ts sets them up.
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    base = `http://127.0.0.1:${port}/api/v1/football`;
    changes = app.get(MatchChangesService);
    matchId = await createMatch('live');
  });

  afterAll(async () => {
    await app?.close();
    await prisma.match.deleteMany({ where: { venueName: { startsWith: PREFIX } } });
    await closeDatabase();
  });

  it('streams "changed" when the match changes', async () => {
    const abort = new AbortController();
    const response = await fetch(`${base}/matches/${matchId}/live`, { signal: abort.signal });
    try {
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toMatch(/^text\/event-stream/);
      // Proxies must not hold the events back.
      expect(response.headers.get('x-accel-buffering')).toBe('no');

      const reader = response.body!.getReader();
      // The connection is open once the headers are in; a change now reaches it.
      await changes.changed([matchId]);
      const seen = await readUntil(reader, 'event: changed');

      expect(seen).toContain(`data: {"matchId":"${matchId}"}`);
    } finally {
      abort.abort();
    }
  });

  it('answers 404, not a stream, for a match that is not there', async () => {
    const response = await fetch(`${base}/matches/${randomUUID()}/live`);

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toMatch(/^application\/json/);
  });

  it('says "end" and closes for a match that is over', async () => {
    const finished = await createMatch('finished');
    const response = await fetch(`${base}/matches/${finished}/live`);

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain('event: end');
  });

  it('serves an unchanged match page as 304 Not Modified, and a changed one in full', async () => {
    detail.mockClear();
    const first = await fetch(`${base}/matches/${matchId}?locale=ar`);
    const etag = first.headers.get('etag');
    expect(first.status).toBe(200);
    expect(etag).toBeTruthy();

    const again = await fetch(`${base}/matches/${matchId}?locale=ar`, {
      headers: revalidate(etag!),
    });
    expect(again.status).toBe(304);
    // Built once: the second request was answered from the page cache.
    expect(detail).toHaveBeenCalledTimes(1);

    await changes.changed([matchId]);
    detail.mockResolvedValueOnce({
      id: matchId,
      events: [{ id: 'goal' }],
      stats: null,
    } as never);
    const changed = await fetch(`${base}/matches/${matchId}?locale=ar`, {
      headers: revalidate(etag!),
    });
    expect(changed.status).toBe(200);
    expect(detail).toHaveBeenCalledTimes(2);
  });
});
