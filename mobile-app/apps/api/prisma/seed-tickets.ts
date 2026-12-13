/**
 * Ticket types for the next fixture, so the buy flow has something to show.
 *
 * Prices in agorot: 45.00 and 90.00 shekels. Idempotent — re-running updates the bands in
 * place rather than stacking a second set.
 *
 * When the database holds no upcoming fixture, the bands go on a clearly labelled demo
 * fixture instead. `demoFixture` below explains why that exists and why it leaves the real
 * fixtures alone.
 *
 *   npm run db:seed-tickets -w @sakhnin/api
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { uuidv7 } from '../src/shared/database/uuid';

const prisma = new PrismaClient();

const BANDS = [
  { key: 'standing', priceMinor: 4500, capacity: 500, ar: 'مدرج', he: 'יציע', en: 'Standing' },
  { key: 'seated', priceMinor: 9000, capacity: 200, ar: 'مقعد', he: 'מושב', en: 'Seated' },
];

/** Stable, so every run updates the one demo row rather than adding another match. */
const DEMO_FIXTURE_REF = 'seed:tickets:demo-fixture';

/**
 * The round is printed on the next-match card, in the match header and in the admin matches
 * list, so it is where the demo says what it is. English like seed-football's own round
 * labels, and inside the column's 40 characters.
 */
const DEMO_ROUND = 'DEV DEMO – not a real fixture';

/**
 * Added to the band names on the demo, because most ticket screens never print the round:
 * the buy screen's list of bands, the ticket in the wallet (season tickets included), the
 * wallet pass and the admin tickets table show the band name instead. The same Latin words
 * in every locale, like the round, so whoever is testing recognises them in all three.
 *
 * Neither label reaches the places that name only the teams and when they play: the fixtures
 * list, the buy screen's heading, and the fixture pickers on the admin tickets page and in
 * the scanner.
 */
const DEMO_BAND_LABEL = 'DEV DEMO';

/** A club seed-football already creates, so the demo invents no team of its own. */
const DEMO_OPPONENT_SLUG = 'maccabi-haifa';

async function main(): Promise<void> {
  const now = new Date();

  // One transaction, so a run that fails part-way changes nothing. Without it a failed band
  // write left the demo already moved forward, with the other band still closing at the old
  // kick-off.
  const { fixture, onDemo, retired } = await prisma.$transaction(async (tx) => {
    const next = await tx.match.findFirst({
      where: {
        status: 'scheduled',
        // Kick-off still ahead, although the next-match card keeps a fixture for three hours
        // after it: sales close at kick-off, so a match already under way has nothing left
        // to sell.
        kickoffAt: { gt: now },
        // The demo is never "the next fixture"; it stands in for there being none. The null
        // branch is not redundant: Prisma compiles `not` to `<>`, which is never true for a
        // NULL, so without it a match with no external reference would be skipped as well.
        OR: [{ externalRef: null }, { externalRef: { not: DEMO_FIXTURE_REF } }],
      },
      orderBy: { kickoffAt: 'asc' },
      select: { id: true, kickoffAt: true },
    });

    const retired = next ? await retireDemoFixture(tx, now) : false;
    const fixture = next ?? (await demoFixture(tx, now));

    // Sales close at kick-off. Selling a ticket to a match already under way is a refund
    // request, not a sale.
    const salesCloseAt = fixture.kickoffAt;

    for (const band of BANDS) {
      // Upserted rather than deleted and recreated. Checkout writes an order line that
      // references the band, and Postgres refuses to delete a band an order references, so
      // after one trip through the buy flow the delete failed — and re-running this file is
      // how the demo fixture is moved forward.
      const type = await tx.ticketType.upsert({
        where: { matchId_key: { matchId: fixture.id, key: band.key } },
        // Capacity is written only when the band is created. From then on it belongs with
        // `held` and `sold`, which count holds and orders that still exist: an admin may
        // have added capacity to cover them, and writing the seeded figure back over it
        // broke `held + sold <= capacity` and failed the run.
        update: { priceMinor: band.priceMinor, salesCloseAt },
        create: {
          id: uuidv7(),
          matchId: fixture.id,
          key: band.key,
          priceMinor: band.priceMinor,
          capacity: band.capacity,
          salesCloseAt,
        },
        select: { id: true },
      });
      for (const locale of ['ar', 'he', 'en'] as const) {
        const name = next ? band[locale] : `${band[locale]} – ${DEMO_BAND_LABEL}`;
        await tx.ticketTypeTranslation.upsert({
          where: { ticketTypeId_locale: { ticketTypeId: type.id, locale } },
          update: { name },
          create: { id: uuidv7(), ticketTypeId: type.id, locale, name },
        });
      }
    }

    return { fixture, onDemo: !next, retired };
  });

  // Reported once the transaction has committed, so nothing here describes a change that a
  // failure later in the run rolled back.
  if (retired) {
    console.log(
      'Cancelled the demo fixture and closed its ticket sales: ' +
        'a real upcoming fixture exists now.',
    );
  }
  if (onDemo) {
    console.log(
      'No scheduled match in the database kicks off in the future, so the tickets go on a ' +
        `demo fixture instead ("${DEMO_ROUND}", ${fixture.kickoffAt.toISOString()}). ` +
        'The real fixtures are left as they are.',
    );
  }
  const target = onDemo ? 'the demo fixture' : 'the next fixture';
  console.log(
    `Seeded ${BANDS.length} ticket types for ${target}, on sale until kick-off at ` +
      `${fixture.kickoffAt.toISOString()}.`,
  );
}

/**
 * A stand-in fixture for when the database has no upcoming match.
 *
 * seed-football seeds real, sourced fixtures, and real fixtures go stale: it was written in
 * the 2026 summer break, and once its last scheduled match has kicked off there is nothing
 * left to sell tickets for. Moving a real fixture to a made-up date, or inventing the next
 * round, would be the quietly-wrong data seed-football was rewritten to remove. So the real
 * rows are left alone, and the buy flow gets a fixture whose round and band names say it is
 * not real.
 *
 * Kick-off is recomputed on every run, a fortnight out at seed-football's 17:00 UTC slot, so
 * the demo never goes stale itself. A demo row left by an earlier run is moved forward rather
 * than duplicated.
 */
async function demoFixture(
  tx: Prisma.TransactionClient,
  now: Date,
): Promise<{ id: string; kickoffAt: Date }> {
  // One after another rather than in parallel: the queries share the transaction's single
  // connection, so there is nothing to gain from issuing them together.
  const season = await tx.season.findFirst({
    where: { isCurrent: true, competition: { slug: 'israeli-premier-league' } },
    select: { id: true },
  });
  const club = await tx.team.findFirst({ where: { isClub: true }, select: { id: true } });
  const opponent = await tx.team.findUnique({
    where: { slug: DEMO_OPPONENT_SLUG },
    select: { id: true },
  });
  if (!season || !club || !opponent) {
    // Names what is missing and where it comes from, rather than an instruction to run a
    // seed. The old message told people to run db:seed-football when they already had,
    // because it fired whenever every fixture was in the past.
    const missing = [
      !season && 'the current league season',
      !club && 'the club',
      !opponent && `the team "${DEMO_OPPONENT_SLUG}"`,
    ].filter((item) => item !== false);
    throw new Error(
      'No upcoming fixture, and cannot build a demo fixture without ' +
        `${new Intl.ListFormat('en').format(missing)}. db:seed-football creates them.`,
    );
  }

  const kickoffAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  kickoffAt.setUTCHours(17, 0, 0, 0);

  const fields = {
    seasonId: season.id,
    homeTeamId: club.id,
    awayTeamId: opponent.id,
    kickoffAt,
    // Reset as well as set, so a demo row an operator kicked off, or one a real fixture
    // retired, is scheduled again with no score.
    status: 'scheduled' as const,
    minute: null,
    homeScore: null,
    awayScore: null,
    venueName: 'Doha Stadium',
    round: DEMO_ROUND,
  };
  return tx.match.upsert({
    where: { externalRef: DEMO_FIXTURE_REF },
    update: fields,
    create: { id: uuidv7(), externalRef: DEMO_FIXTURE_REF, ...fields },
    select: { id: true, kickoffAt: true },
  });
}

/**
 * Takes the demo out of the app once a real upcoming fixture exists, so the next-match card
 * offers tickets for the real match rather than for whichever of the two kicks off first.
 *
 * Cancelled rather than deleted: anybody who tried the buy flow against the demo has an order
 * that references its bands, and Postgres will not delete those. No public fixture list shows
 * a cancelled match, and if the real fixtures run out again the next run revives the same row.
 *
 * Its bands stop selling now as well, the same write as the admin's "Stop selling" button.
 * Cancelling the match is not enough on its own: the buy flow reads the sales window and not
 * the match status, so a cancelled demo stayed on sale, to anybody with its id, until its old
 * kick-off.
 */
async function retireDemoFixture(tx: Prisma.TransactionClient, now: Date): Promise<boolean> {
  const cancelled = await tx.match.updateMany({
    where: { externalRef: DEMO_FIXTURE_REF, status: { not: 'cancelled' } },
    data: { status: 'cancelled' },
  });
  const closed = await tx.ticketType.updateMany({
    where: { match: { externalRef: DEMO_FIXTURE_REF }, salesCloseAt: { gt: now } },
    data: { salesCloseAt: now },
  });
  return cancelled.count > 0 || closed.count > 0;
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
