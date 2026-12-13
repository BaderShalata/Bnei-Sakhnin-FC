import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import { FeedError, type ApiFootballClient } from '../feed/api-football.client';
import type { ApiPlayerProfile } from '../feed/api-football.types';
import { PlayerProfileService } from './player-profile.service';

/**
 * Nationalities for every lineup player at two or three requests a team: a team's season
 * pages are read only when one of its lineup players has no profile, every player listed is
 * kept, and a player the pages leave out is not the reason for another read for a month.
 */

const ref = (id: number) => `api-football:${id}`;
const NOW = new Date('2026-12-06T23:00:00Z');

function player(id: number | null, nationality: string | null = 'Israel'): ApiPlayerProfile {
  return { player: { id, name: `Player ${id}`, nationality } };
}

/** Twenty to a page, as the provider pages them. */
function pagesOf(players: ApiPlayerProfile[]): ApiPlayerProfile[][] {
  const pages: ApiPlayerProfile[][] = [];
  for (let i = 0; i < players.length; i += 20) pages.push(players.slice(i, i + 20));
  return pages.length ? pages : [[]];
}

interface Upsert {
  where: { externalRef: string };
  create: { externalRef: string; nationality: string | null; listed: boolean };
  update: { nationality?: string | null; listed: boolean };
}

function setup(
  pending: { team_ref: string; season_label: string; players: string[] }[],
  squads: Record<number, ApiPlayerProfile[][]>,
  options: {
    totalPages?: (teamId: number) => number;
    /** What a player's own profile says, for those the pages leave out. */
    profiles?: Record<number, string | null>;
  } = {},
) {
  const written: Upsert[] = [];
  const prisma = {
    $queryRaw: vi.fn((_strings: TemplateStringsArray, ...values: unknown[]) => {
      const limit = values[values.length - 1] as number;
      return Promise.resolve(pending.slice(0, limit));
    }),
    feedPlayerProfile: { upsert: vi.fn((args: Upsert) => args) },
    $transaction: vi.fn((ops: Upsert[]) => {
      written.push(...ops);
      return Promise.resolve(ops);
    }),
  };
  const client = {
    teamPlayers: vi.fn((teamId: number, _season: number, page: number) =>
      Promise.resolve({
        items: squads[teamId]?.[page - 1] ?? [],
        remainingToday: 7_000 - client.teamPlayers.mock.calls.length,
        totalPages: options.totalPages?.(teamId) ?? squads[teamId]?.length ?? 0,
      }),
    ),
    playerProfile: vi.fn((id: number) =>
      Promise.resolve({
        items:
          id in (options.profiles ?? {}) ? [player(id, options.profiles![id] ?? null)] : [],
        remainingToday: 6_000,
      }),
    ),
  };
  const service = new PlayerProfileService(
    prisma as unknown as PrismaService,
    client as unknown as ApiFootballClient,
  );
  service.pauseMs = 0;
  const run = (teams = 8, deadlineAt = Date.now() + 60_000, lookups = 30) =>
    service.syncPending({ teams, deadlineAt, now: NOW, fallbackSeason: 2026, lookups });
  const row = (externalRef: string) =>
    written.find((w) => w.where.externalRef === externalRef);
  return { prisma, client, service, run, written, row };
}

describe('PlayerProfileService', () => {
  it("reads a team's season to its last page and keeps every player it lists", async () => {
    const squad = Array.from({ length: 25 }, (_, i) =>
      player(1000 + i, i === 0 ? 'Ghana' : 'Israel'),
    );
    const { client, run, written, row } = setup(
      [{ team_ref: ref(4195), season_label: '2026/27', players: [ref(1000), ref(1001)] }],
      { 4195: pagesOf(squad) },
    );

    const pass = await run();

    expect(client.teamPlayers.mock.calls).toEqual([
      [4195, 2026, 1],
      [4195, 2026, 2],
    ]);
    expect(pass).toEqual({
      teams: 1,
      requests: 2,
      stored: 25,
      unlisted: 0,
      lookups: 0,
      remaining: 6_998,
      more: false,
    });
    // Everyone listed, not only the two in a lineup: the next lineup costs nothing.
    expect(written).toHaveLength(25);
    expect(row(ref(1000))!.create).toMatchObject({ nationality: 'Ghana', listed: true });
    expect(row(ref(1024))!.create).toMatchObject({ nationality: 'Israel', listed: true });
  });

  it('asks for a player the pages leave out on their own, and keeps the country it gives', async () => {
    const { client, run, row } = setup(
      [{ team_ref: ref(563), season_label: '2026/27', players: [ref(1), ref(77)] }],
      { 563: pagesOf([player(1), player(2)]) },
      { profiles: { 77: 'Israel' } },
    );
    const pass = await run();
    expect(client.playerProfile.mock.calls).toEqual([[77]]);
    expect(pass).toMatchObject({ stored: 2, unlisted: 1, lookups: 1, requests: 2 });
    expect(row(ref(77))!.create).toEqual({
      externalRef: ref(77),
      nationality: 'Israel',
      listed: false,
      checkedAt: NOW,
    });
  });

  it('records one still without a country, so the team is not read again for them', async () => {
    const { run, row } = setup(
      [{ team_ref: ref(563), season_label: '2026/27', players: [ref(1), ref(77)] }],
      { 563: pagesOf([player(1), player(2)]) },
      { profiles: { 77: null } },
    );
    const pass = await run();
    expect(pass).toMatchObject({ unlisted: 1, lookups: 1 });
    expect(row(ref(77))!.create).toEqual({
      externalRef: ref(77),
      nationality: null,
      listed: false,
      checkedAt: NOW,
    });
    expect(row(ref(77))!.update).toEqual({ listed: false, checkedAt: NOW });
  });

  it('asks for no one on their own once the pass has no lookups to spare', async () => {
    const { client, run, row } = setup(
      [{ team_ref: ref(563), season_label: '2026/27', players: [ref(76), ref(77)] }],
      { 563: pagesOf([player(1)]) },
      { profiles: { 76: 'Ghana', 77: 'Israel' } },
    );
    const pass = await run(8, Date.now() + 60_000, 1);
    expect(client.playerProfile).toHaveBeenCalledTimes(1);
    expect(pass).toMatchObject({ unlisted: 2, lookups: 1 });
    expect(row(ref(76))!.create.nationality).toBe('Ghana');
    expect(row(ref(77))!.create.nationality).toBeNull();
  });

  it('never erases a nationality already known when a page leaves it out', async () => {
    const { run, row } = setup(
      [{ team_ref: ref(563), season_label: '2026/27', players: [ref(1)] }],
      { 563: pagesOf([player(1, null), player(2, '  Nigeria ')]) },
    );
    await run();
    expect(row(ref(1))!.update).toEqual({ listed: true, checkedAt: NOW });
    expect(row(ref(2))!.update).toEqual({
      nationality: 'Nigeria',
      listed: true,
      checkedAt: NOW,
    });
  });

  it('reads as many teams as it is given, and says when more are waiting', async () => {
    const pending = [1, 2, 3].map((id) => ({
      team_ref: ref(id),
      season_label: '2026/27',
      players: [ref(id * 100)],
    }));
    const squads = { 1: pagesOf([player(100)]), 2: pagesOf([player(200)]), 3: [[]] };
    const { prisma, client, run } = setup(pending, squads);

    const pass = await run(2);
    expect(client.teamPlayers.mock.calls.map(([team]) => team)).toEqual([1, 2]);
    expect(pass).toMatchObject({ teams: 2, more: true });
    // One more than it reads, to know whether any are left.
    const values = prisma.$queryRaw.mock.calls[0]!.slice(1);
    expect(values[values.length - 1]).toBe(3);
  });

  it('stops at the deadline between pages, and then marks no one as missing', async () => {
    const squad = Array.from({ length: 45 }, (_, i) => player(i + 1));
    const { client, run, written } = setup(
      [{ team_ref: ref(9), season_label: '2026/27', players: [ref(1), ref(999)] }],
      { 9: pagesOf(squad) },
    );
    const pass = await run(8, Date.now() - 1);
    expect(client.teamPlayers).toHaveBeenCalledTimes(1);
    expect(pass).toMatchObject({ teams: 0, stored: 20, unlisted: 0, more: true });
    expect(written.some((w) => w.where.externalRef === ref(999))).toBe(false);
  });

  it('reads no more than a squad has pages, whatever the provider claims', async () => {
    const { client, run } = setup(
      [{ team_ref: ref(9), season_label: '2026/27', players: [ref(1)] }],
      { 9: pagesOf([player(1)]) },
      { totalPages: () => 400 },
    );
    await run();
    expect(client.teamPlayers).toHaveBeenCalledTimes(PlayerProfileService.PAGE_CAP);
  });

  it("uses the season the match was played in, or the feed's when its label has no year", async () => {
    const { client, run } = setup(
      [
        { team_ref: ref(1), season_label: '2025/26', players: [ref(10)] },
        { team_ref: ref(2), season_label: 'Friendlies', players: [ref(20)] },
      ],
      { 1: [[]], 2: [[]] },
    );
    await run();
    expect(client.teamPlayers.mock.calls).toEqual([
      [1, 2025, 1],
      [2, 2026, 1],
    ]);
  });

  it('skips a listed player without a usable id, and a team ref that is not the feed’s', async () => {
    const { client, run, written } = setup(
      [
        { team_ref: 'seed:team-1', season_label: '2026/27', players: [ref(1)] },
        { team_ref: ref(5), season_label: '2026/27', players: [ref(1)] },
      ],
      { 5: [[player(null), player(-3), player(1)]] },
    );
    await run();
    expect(client.teamPlayers.mock.calls.map(([team]) => team)).toEqual([5]);
    expect(written.map((w) => w.where.externalRef)).toEqual([ref(1)]);
  });

  it('keeps the teams already read when the provider refuses a later one', async () => {
    const { client, run, written } = setup(
      [
        { team_ref: ref(1), season_label: '2026/27', players: [ref(10)] },
        { team_ref: ref(2), season_label: '2026/27', players: [ref(20)] },
      ],
      { 1: pagesOf([player(10)]) },
    );
    client.teamPlayers.mockImplementation((teamId: number) =>
      teamId === 2
        ? Promise.reject(new FeedError('quota', 'requests: limit reached'))
        : Promise.resolve({ items: [player(10)], remainingToday: 1, totalPages: 1 }),
    );
    await expect(run()).rejects.toMatchObject({ kind: 'quota' });
    expect(written.map((w) => w.where.externalRef)).toEqual([ref(10)]);
  });
});
