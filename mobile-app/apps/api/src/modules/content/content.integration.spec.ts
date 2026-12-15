import { afterAll, describe, expect, it } from 'vitest';

import { closeDatabase, prisma } from '@/test/integration-setup';

/**
 * Shallow smoke tests over the read paths, against a real database.
 *
 * The point is not to characterise behaviour — the unit tests do that — but to notice when
 * a query stops working at all. The failure that motivated this file was invisible to
 * forty passing unit tests because none of them touch Postgres.
 */
afterAll(closeDatabase);

describe('content (integration)', () => {
  it('published articles are readable and carry a translation', async () => {
    const rows = await prisma.article.findMany({
      where: { status: 'published', deletedAt: null },
      include: { translations: true },
      take: 5,
    });
    expect(rows.length).toBeGreaterThan(0);
    // An article with no translation in any language should never have been publishable.
    for (const row of rows) expect(row.translations.length).toBeGreaterThan(0);
  });

  it('at least one article exists in only one language, so fallback is exercised', async () => {
    // A fixture set where everything exists in every language never tests the path that
    // matters in practice.
    const rows = await prisma.article.findMany({ include: { translations: true } });
    expect(rows.some((r) => r.translations.length === 1)).toBe(true);
  });

  it('a cover image resolves to a confirmed media asset', async () => {
    const withCover = await prisma.article.findFirst({
      where: { coverImageId: { not: null } },
      select: { coverImageId: true },
    });
    if (!withCover?.coverImageId) return; // no covers seeded is acceptable
    const asset = await prisma.mediaAsset.findUnique({
      where: { id: withCover.coverImageId },
      select: { status: true },
    });
    // An article must never point at a pending or rejected asset — pending is unverified
    // and rejected has already been deleted from storage.
    expect(asset?.status).toBe('ready');
  });
});

describe('football (integration)', () => {
  it('the squad has players in more than one position', async () => {
    const positions = await prisma.player.groupBy({
      by: ['position'],
      where: { isActive: true },
    });
    expect(positions.length).toBeGreaterThan(1);
  });

  it('no two active players share a squad number, but where the club website gives them one', async () => {
    // The constraint the admin enforces; asserted against real data in case it is ever
    // bypassed by a seed or an import. The squad read from the club website (club-site-feed)
    // follows the website even where it gives two players one shirt, and its importer logs a
    // warning naming them. The website does so with 16 alone, by mistake: Subhi Abu Yunes
    // plays in 34. Any other shared shirt fails here, so an import gone wrong still shows, as
    // does a shared shirt with a player who is not the website's (whose id is null).
    const KNOWN_WEBSITE_DUPLICATES = new Set([16]);
    const rows = await prisma.player.findMany({
      where: { isActive: true, squadNumber: { not: null } },
      select: { squadNumber: true, clubSiteId: true },
    });
    const byNumber = new Map<number, (string | null)[]>();
    for (const row of rows) {
      byNumber.set(row.squadNumber!, [
        ...(byNumber.get(row.squadNumber!) ?? []),
        row.clubSiteId,
      ]);
    }
    const clashes = [...byNumber].filter(
      ([number, players]) =>
        players.length > 1 &&
        (players.includes(null) || !KNOWN_WEBSITE_DUPLICATES.has(number)),
    );
    expect(clashes).toEqual([]);
  });

  it('every finished match has both scores', async () => {
    const bad = await prisma.match.findMany({
      where: {
        status: 'finished',
        OR: [{ homeScore: null }, { awayScore: null }],
      },
      select: { id: true },
    });
    // Half a scoreline is how "1 - null" reaches a supporter's home screen.
    expect(bad).toHaveLength(0);
  });

  it('a finished match timeline agrees with its scoreline', async () => {
    // The seed generates goals from the recorded score, and the operator derives the score
    // from the goals. Either way they must agree, and disagreeing is the single most
    // trust-destroying thing a match page can do.
    const match = await prisma.match.findFirst({
      where: { status: 'finished', events: { some: { type: 'goal' } } },
      include: { events: { where: { deletedAt: null } } },
    });
    if (!match) return;

    const scoring = ['goal', 'penalty_scored'];
    const homeGoals = match.events.filter(
      (e) => scoring.includes(e.type) && e.teamId === match.homeTeamId,
    ).length;
    const homeOwnGoals = match.events.filter(
      (e) => e.type === 'own_goal' && e.teamId === match.awayTeamId,
    ).length;

    expect(homeGoals + homeOwnGoals).toBe(match.homeScore);
  });

  it('the league table adds up', async () => {
    const rows = await prisma.standingRow.findMany();
    for (const row of rows) {
      expect(row.played).toBe(row.won + row.drawn + row.lost);
      expect(row.points).toBe(row.won * 3 + row.drawn - row.pointsDeducted);
    }
  });
});
