import { describe, expect, it, vi } from 'vitest';
import type { Response } from 'express';

import type { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { FootballController } from '../football.controller';
import { FootballService } from '../football.service';
import { StandingsService } from '../standings.service';
import type { MatchDetailService } from '../match-detail.service';
import type { PlayerPhotoService } from '../player-photos/player-photo.service';
import { ClubSitePhotoService } from '../club-site/club-site-photo.service';
import type { MatchLiveService } from '../live/match-live.service';
import type { MatchPageCache } from '../live/match-page-cache';
import type { SquadService } from '../squad.service';
import { hostedCrestPath } from './crest';
import type { TeamCrestService } from './team-crest.service';

/**
 * What leaves the API about crests: responses carry the club's own copy or nothing, and the
 * image endpoint answers with headers that let every phone keep the image.
 */

const TEAM = '01a24cee-f2aa-73b2-9a62-6eb958af23ff';
const VERSION = 'e543ea203edf';
const PROVIDER = 'https://media.api-sports.io/football/teams/604.png';
const HOSTED = hostedCrestPath(TEAM, VERSION);

function fakeResponse() {
  const headers: Record<string, string> = {};
  const res = {
    set: vi.fn((values: Record<string, string>) => Object.assign(headers, values)),
    send: vi.fn(),
  };
  return { res, headers };
}

function controller(read: TeamCrestService['read']) {
  return new FootballController(
    {} as FootballService,
    {} as SquadService,
    {} as StandingsService,
    {} as MatchDetailService,
    { read } as TeamCrestService,
    {} as PlayerPhotoService,
    {} as ClubSitePhotoService,
    {} as MatchPageCache,
    {} as MatchLiveService,
  );
}

describe('GET /football/teams/:id/crest', () => {
  const body = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  const read = vi.fn().mockResolvedValue({ version: VERSION, body, contentType: 'image/png' });

  it('lets the current version be cached for a year', async () => {
    const { res, headers } = fakeResponse();
    await controller(read).crest(TEAM, VERSION, res as unknown as Response);
    expect(headers).toEqual({
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: `"${VERSION}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    expect(res.send).toHaveBeenCalledWith(body);
  });

  it('serves an old or missing version briefly', async () => {
    for (const v of ['000000000000', undefined]) {
      const { res, headers } = fakeResponse();
      await controller(read).crest(TEAM, v, res as unknown as Response);
      expect(headers['Cache-Control']).toBe('public, max-age=300');
      expect(res.send).toHaveBeenCalledWith(body);
    }
  });

  it('answers 404 when the club holds no crest for the team', async () => {
    const { res } = fakeResponse();
    const missing = vi.fn().mockResolvedValue(null);
    const attempt = controller(missing).crest(TEAM, VERSION, res as unknown as Response);
    await expect(attempt).rejects.toBeInstanceOf(AppError);
    await expect(attempt).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(res.send).not.toHaveBeenCalled();
  });
});

describe('crestUrl in responses', () => {
  const team = (slug: string, crestUrl: string | null, isClub = false) => ({
    slug,
    crestUrl,
    isClub,
    translations: [{ locale: 'en', name: slug, shortName: slug }],
  });

  it("is the club's copy or nothing in match views, never the provider's URL", () => {
    const view = new FootballService({} as PrismaService).toPublicView(
      {
        id: 'm1',
        kickoffAt: new Date('2026-12-07T18:00:00Z'),
        status: 'scheduled',
        minute: null,
        homeScore: null,
        awayScore: null,
        venueName: null,
        round: null,
        homeTeam: team('bnei-sakhnin', null, true),
        awayTeam: team('maccabi-tel-aviv', PROVIDER),
        season: { competition: { slug: 'israeli-premier-league', translations: [] } },
      },
      'en',
    );
    expect(view.competitionSlug).toBe('israeli-premier-league');
    expect(view.homeTeam.crestUrl).toBeNull();
    expect(view.awayTeam.crestUrl).toBeNull();

    const hosted = new FootballService({} as PrismaService).toPublicView(
      {
        id: 'm2',
        kickoffAt: new Date('2026-12-12T18:00:00Z'),
        status: 'scheduled',
        minute: null,
        homeScore: null,
        awayScore: null,
        venueName: null,
        round: null,
        homeTeam: team('maccabi-netanya', 'https://cdn.sakhnin.test/netanya.png'),
        awayTeam: team('maccabi-tel-aviv', HOSTED),
        season: { competition: { slug: 'israeli-premier-league', translations: [] } },
      },
      'en',
    );
    expect(hosted.homeTeam.crestUrl).toBe('https://cdn.sakhnin.test/netanya.png');
    expect(hosted.awayTeam.crestUrl).toBe(HOSTED);
  });

  it('is the same in the league table', async () => {
    const row = (position: number, crestUrl: string | null) => ({
      position,
      played: 13,
      won: 1,
      drawn: 1,
      lost: 1,
      goalsFor: 1,
      goalsAgainst: 1,
      points: 4,
      pointsDeducted: 0,
      recentForm: [],
      team: team(`team-${position}`, crestUrl),
    });
    const prisma = {
      season: {
        findFirst: vi.fn().mockResolvedValue({
          id: 's1',
          label: '2026/27',
          competitionId: 'c1',
          competition: {
            slug: 'israeli-premier-league',
            translations: [{ locale: 'en', name: 'Ligat Ha’Al' }],
          },
        }),
      },
      standingRow: {
        findMany: vi.fn().mockResolvedValue([row(1, HOSTED), row(2, PROVIDER), row(3, null)]),
      },
    };
    const table = await new StandingsService(prisma as unknown as PrismaService).table('en');
    expect(table.rows.map((r) => r.crestUrl)).toEqual([HOSTED, null, null]);
    expect(table.competitionSlug).toBe('israeli-premier-league');
  });
});
