import { afterAll, describe, expect, it } from 'vitest';

import { closeDatabase, prisma } from '@/test/integration-setup';

/**
 * The league table against the matches it claims to summarise.
 *
 * The standings row is a *projection*, refreshed from the provider rather than computed
 * from results — deliberately, because the league applies deductions and tie-break rules
 * this model does not carry. That is the right call and it is also the risk: a projection
 * is free to drift from the thing it projects, and nothing notices until a supporter reads
 * a form guide that disagrees with the results page one tap away.
 *
 * Arithmetic (`played = W + D + L`, `points = 3W + D − deductions`) is covered elsewhere.
 * These check the projection against reality.
 */
const OUTCOMES = ['W', 'D', 'L'];

afterAll(async () => {
  await closeDatabase();
});

describe('league table against the results (integration)', () => {
  it('every form entry is a result, not a stray letter', async () => {
    // The form guide carries the letter as well as the colour, so that a colour-blind
    // supporter can read it. A junk value is therefore visible nonsense rather than a
    // silently wrong tint.
    const rows = await prisma.standingRow.findMany({
      include: { team: { select: { slug: true } } },
    });
    const bad = rows.flatMap((row) =>
      row.recentForm
        .filter((f) => !OUTCOMES.includes(f))
        .map((f) => `${row.team.slug}: ${JSON.stringify(f)}`),
    );
    expect(bad).toEqual([]);
  });

  it('the form guide is capped at five', async () => {
    // The schema says the importer caps it. If it ever stops, the table row grows without
    // limit and pushes the columns that matter off a 360dp screen.
    const rows = await prisma.standingRow.findMany({
      include: { team: { select: { slug: true } } },
    });
    const tooLong = rows
      .filter((row) => row.recentForm.length > 5)
      .map((row) => `${row.team.slug}: ${row.recentForm.length}`);
    expect(tooLong).toEqual([]);
  });

  it('the form guide agrees with the matches that exist', async () => {
    // The check that matters. Form is stored newest-first; finished matches are ordered
    // the same way, and the two are compared entry by entry, as far as both go. That holds
    // only for a team whose latest matches are all here. The database holds the club's
    // matches and no others (both importers fetch the club's fixtures alone), so another
    // team's newest stored match is its last meeting with the club, not its last match.
    // Compared, then: the club's rows, and any other team's whose whole season is stored.
    // Other teams' form is the unit tests' to check (recentFormFor, club-site.mapping.spec).
    const rows = await prisma.standingRow.findMany({
      include: { team: { select: { id: true, slug: true, isClub: true } } },
    });

    const disagreements: string[] = [];
    let compared = 0;

    for (const row of rows) {
      const matches = await prisma.match.findMany({
        where: {
          status: 'finished',
          // The row's own season, not every match in the database. A standings row
          // summarises one season, so comparing it against another season's results
          // compares two different tables. This was correct only by accident while the
          // seed held a single season; it broke the moment last season's real results
          // were seeded alongside this season's fixtures.
          seasonId: row.seasonId,
          OR: [{ homeTeamId: row.team.id }, { awayTeamId: row.team.id }],
        },
        orderBy: { kickoffAt: 'desc' },
        select: {
          kickoffAt: true,
          homeTeamId: true,
          homeScore: true,
          awayScore: true,
        },
      });

      if (!row.team.isClub && matches.length < row.played) continue;

      const actual = matches.map((m) => {
        const home = m.homeTeamId === row.team.id;
        const ours = (home ? m.homeScore : m.awayScore) ?? 0;
        const theirs = (home ? m.awayScore : m.homeScore) ?? 0;
        return ours > theirs ? 'W' : ours === theirs ? 'D' : 'L';
      });

      const comparable = Math.min(actual.length, row.recentForm.length);
      if (comparable > 0) compared += 1;
      for (let i = 0; i < comparable; i += 1) {
        if (actual[i] !== row.recentForm[i]) {
          disagreements.push(
            `${row.team.slug} #${i + 1}: table says ${row.recentForm[i]}, ` +
              `the match on ${matches[i]!.kickoffAt.toISOString().slice(0, 10)} was a ${actual[i]}`,
          );
        }
      }
    }

    // A check that skipped every row would pass against any table.
    expect(compared).toBeGreaterThan(0);
    expect(disagreements).toEqual([]);
  });

  it('a team cannot have played fewer matches than the results show', async () => {
    // The projection may be ahead of the fixtures this database holds — that is expected,
    // since it summarises a whole season. It must never be *behind* them: a table saying a
    // team has played twice when three of its results are on the results page is a table
    // contradicting the page beside it.
    const rows = await prisma.standingRow.findMany({
      include: { team: { select: { id: true, slug: true } } },
    });

    const behind: string[] = [];
    for (const row of rows) {
      const played = await prisma.match.count({
        where: {
          status: 'finished',
          // Same season as the row, for the same reason as above.
          seasonId: row.seasonId,
          OR: [{ homeTeamId: row.team.id }, { awayTeamId: row.team.id }],
        },
      });
      if (row.played < played) {
        behind.push(`${row.team.slug}: table says ${row.played}, results show ${played}`);
      }
    }
    expect(behind).toEqual([]);
  });

  it('the summer-break fallback has a table to fall back to', async () => {
    // The service shows the previous season's final table while the current season has no
    // played match (standings.service.ts). That behaviour is only as good as the data
    // behind it: if the current season is unplayed, SOME season of the same competition
    // must hold a real table, or the screen is fourteen rows of zeros all summer.
    const current = await prisma.season.findFirst({ where: { isCurrent: true } });
    if (!current) return;

    const currentRows = await prisma.standingRow.findMany({
      where: { seasonId: current.id },
      select: { played: true },
    });
    const currentUnplayed = currentRows.every((row) => row.played === 0);
    if (!currentUnplayed) return; // The season is underway; the fallback is dormant.

    const previous = await prisma.season.findFirst({
      where: {
        competitionId: current.competitionId,
        standings: { some: { played: { gt: 0 } } },
      },
      orderBy: { label: 'desc' },
    });
    expect(previous, 'no previous season with a played table').not.toBeNull();
    expect(previous!.label < current.label).toBe(true);

    const rows = await prisma.standingRow.findMany({ where: { seasonId: previous!.id } });
    // A final table is a full league, not a fragment.
    expect(rows.length).toBeGreaterThanOrEqual(14);
  });
});
