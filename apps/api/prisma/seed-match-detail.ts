/**
 * Timelines, lineups and statistics for every finished match.
 *
 * Two properties matter and both were learned the hard way while writing this:
 *
 *   - Goals are generated FROM the recorded score, so a timeline can never contradict the
 *     scoreline. An earlier version attached three goals to a 0-0 draw, which is the
 *     fastest possible way to make a match page untrustworthy.
 *   - Every finished match is covered, not just one. Seeding a single match left the rest
 *     showing "no events recorded", which is indistinguishable from a broken screen.
 *
 *   npm run db:seed-match-detail -w @sakhnin/api
 */
import { PrismaClient, type MatchEventType } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

interface SeedPlayer {
  id: string;
  squadNumber: number | null;
  position: string;
}

interface SeedEvent {
  type: MatchEventType;
  minute: number;
  stoppage?: number;
  team: string;
  // `| undefined` explicitly, not just `?`. Under exactOptionalPropertyTypes an optional
  // property refuses an explicitly-passed `undefined`, and `pick()` returns exactly that
  // when the squad is short. This file was outside the type checker until tsconfig started
  // including prisma/, which is why it compiled.
  player?: string | undefined;
  related?: string | undefined;
}

const GOAL_MINUTES = [12, 27, 34, 51, 63, 78, 88];

async function seedOne(
  match: {
    id: string;
    homeTeamId: string;
    awayTeamId: string;
    homeScore: number | null;
    awayScore: number | null;
    homeTeam: { isClub: boolean; slug: string };
    awayTeam: { isClub: boolean; slug: string };
  },
  players: SeedPlayer[],
): Promise<void> {
  const clubId = match.homeTeam.isClub ? match.homeTeamId : match.awayTeamId;
  const oppId = match.homeTeam.isClub ? match.awayTeamId : match.homeTeamId;

  await prisma.matchEvent.deleteMany({ where: { matchId: match.id } });
  await prisma.matchLineupEntry.deleteMany({ where: { matchId: match.id } });
  await prisma.matchTeamStats.deleteMany({ where: { matchId: match.id } });

  const homeGoals = match.homeScore ?? 0;
  const awayGoals = match.awayScore ?? 0;
  const pick = (i: number): string | undefined => players[i % players.length]?.id;

  const events: SeedEvent[] = [];
  let m = 0;

  for (let i = 0; i < homeGoals; i += 1) {
    events.push({
      type: 'goal',
      minute: GOAL_MINUTES[m++ % GOAL_MINUTES.length]!,
      team: match.homeTeamId,
      ...(match.homeTeam.isClub ? { player: pick(8 + i), related: pick(7 + i) } : {}),
    });
  }
  for (let i = 0; i < awayGoals; i += 1) {
    events.push({
      type: 'goal',
      minute: GOAL_MINUTES[m++ % GOAL_MINUTES.length]!,
      team: match.awayTeamId,
      ...(match.awayTeam.isClub ? { player: pick(9 + i), related: pick(6 + i) } : {}),
    });
  }

  events.push(
    { type: 'yellow_card', minute: 23, team: oppId },
    { type: 'substitution', minute: 61, team: clubId, player: pick(5), related: pick(10) },
    { type: 'yellow_card', minute: 68, team: clubId, player: pick(3) },
  );
  // A red card only in the heavier defeats, so every match does not read identically.
  if (Math.abs(homeGoals - awayGoals) >= 2) {
    events.push({ type: 'red_card', minute: 86, team: oppId });
  }
  events.sort((a, b) => a.minute - b.minute);

  for (const e of events) {
    await prisma.matchEvent.create({
      data: {
        id: randomUUID(),
        matchId: match.id,
        type: e.type,
        minute: e.minute,
        stoppageMinute: e.stoppage ?? null,
        teamId: e.team,
        playerId: e.player ?? null,
        relatedPlayerId: e.related ?? null,
      },
    });
  }

  // Club lineup from the real squad; opposition as plain names, since they are not ours.
  // With fewer than 11 squad members everyone starts and the bench is empty, which
  // reflects the squad that exists rather than inventing players.
  const startingCount = Math.min(11, players.length);
  for (const [index, player] of players.slice(0, 14).entries()) {
    await prisma.matchLineupEntry.create({
      data: {
        id: randomUUID(),
        matchId: match.id,
        teamId: clubId,
        playerId: player.id,
        squadNumber: player.squadNumber,
        isStarting: index < startingCount,
        isCaptain: index === 5,
        position: player.position,
      },
    });
  }
  for (let i = 1; i <= 14; i += 1) {
    await prisma.matchLineupEntry.create({
      data: {
        id: randomUUID(),
        matchId: match.id,
        teamId: oppId,
        playerName: `Opposition ${i}`,
        squadNumber: i,
        isStarting: i <= 11,
      },
    });
  }

  const clubGoals = match.homeTeam.isClub ? homeGoals : awayGoals;
  const oppGoals = match.homeTeam.isClub ? awayGoals : homeGoals;
  // Possession is written as a complementary pair so it always sums to exactly 100. Two
  // percentages that do not add up are immediately obvious to anyone reading the screen.
  const clubPossession = 46 + Math.min(12, clubGoals * 4);

  await prisma.matchTeamStats.createMany({
    data: [
      {
        matchId: match.id,
        teamId: clubId,
        possessionPercent: clubPossession,
        shots: 8 + clubGoals * 2,
        shotsOnTarget: 3 + clubGoals,
        corners: 4 + clubGoals,
        fouls: 11,
        offsides: 2,
        yellowCards: 1,
        redCards: 0,
      },
      {
        matchId: match.id,
        teamId: oppId,
        possessionPercent: 100 - clubPossession,
        shots: 7 + oppGoals * 2,
        shotsOnTarget: 2 + oppGoals,
        corners: 3 + oppGoals,
        fouls: 15,
        offsides: 3,
        yellowCards: 1,
        redCards: Math.abs(homeGoals - awayGoals) >= 2 ? 1 : 0,
      },
    ],
  });

  console.log(
    `  ${match.homeTeam.slug} ${homeGoals}-${awayGoals} ${match.awayTeam.slug}: ${events.length} events`,
  );
}

async function main(): Promise<void> {
  const finished = await prisma.match.findMany({
    where: { status: 'finished' },
    include: { homeTeam: true, awayTeam: true },
  });
  if (finished.length === 0) {
    throw new Error('No finished match. Run: npm run db:seed-football -w @sakhnin/api');
  }

  const players = await prisma.player.findMany({
    take: 14,
    orderBy: { squadNumber: 'asc' },
    select: { id: true, squadNumber: true, position: true },
  });
  if (players.length === 0) {
    throw new Error('No players. Run: npm run db:seed-squad -w @sakhnin/api');
  }

  console.log('Seeding match detail…');
  for (const match of finished) {
    await seedOne(match, players);
  }
  console.log(`Done — ${finished.length} matches.`);
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
