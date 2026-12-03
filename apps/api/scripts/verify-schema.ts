/**
 * Post-migration schema verification.
 *
 * Some database objects cannot be expressed in schema.prisma — generated columns, and
 * indexes with an operator class such as `gin_trgm_ops`. Anything Prisma cannot see,
 * `prisma migrate diff` treats as drift and the next generated migration DROPs it.
 *
 * That is not hypothetical. The full-text search columns and all four of their indexes
 * were silently dropped by an unrelated migration, and search failed for every locale
 * until a screenshot in Hebrew happened to show the error. No test caught it because none
 * of them touch the database.
 *
 * This runs after `migrate deploy` in CI, so the next time it happens the build fails
 * instead of the feature.
 *
 *   npm run db:verify -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const REQUIRED_COLUMNS: { table: string; column: string }[] = [
  { table: 'article_translations', column: 'search_vector' },
  { table: 'player_translations', column: 'search_vector' },
];

const REQUIRED_INDEXES = [
  'idx_article_translations_search',
  'idx_article_translations_title_trgm',
  'idx_player_translations_search',
  'idx_player_translations_name_trgm',
  // Partial, so Prisma cannot express it and therefore cannot see it — the same blind spot
  // that let a generated migration DROP the four above.
  'idx_outbox_messages_pending_attempt',
  // One vote per person per option, enforced by the database rather than by the service.
  // A service check alone loses to two requests arriving together — which is exactly what a
  // man-of-the-match poll gets on the final whistle.
  'uq_poll_votes_poll_user_option',
  // The webhook replay defence: a provider retrying a delivery is normal, issuing a second
  // set of tickets for it is not.
  'uq_webhook_events_provider_event',
  // Partial, so Prisma cannot see them. Reporting the same post ten times is one supporter,
  // not ten reports — counting it ten times lets a small group push anything to the top of
  // the moderation queue.
  'uq_content_reports_post',
  'uq_content_reports_comment',
  // Two overlapping suspensions mean lifting one leaves the other, which reads to the
  // supporter as a ban nobody will admit to.
  'uq_community_suspensions_active',
  // Two overlapping memberships mean cancelling the first leaves the second, and the
  // supporter is charged for something nobody can see.
  'uq_memberships_active',
  'uq_season_tickets_user_season',
  // Asking for a second reset link invalidates the first, so a stack of working links cannot
  // accumulate in an inbox somebody else may later reach.
  'uq_password_reset_live',
];

/**
 * CHECK constraints. Prisma cannot express any of them, so nothing else would notice their
 * absence — and each one is guarding a state that fails quietly rather than loudly: a poll
 * that closes before it opens looks like a poll nobody voted in.
 */
const REQUIRED_CONSTRAINTS = [
  'ck_polls_window',
  'ck_polls_max_selections',
  'ck_poll_options_vote_count',
  'ck_prediction_rounds_window',
  'ck_loyalty_balance_after',
  'ck_loyalty_accounts_balance',
  // The one that stops a stadium being oversold. ARCHITECTURE §7.1: "the invariant is
  // enforced by the database, so no application bug or race can violate it."
  'ck_ticket_types_inventory',
  'ck_ticket_types_counters',
  'ck_ticket_types_price',
  // A hold cannot be both released and converted — that would mean the counters moved twice.
  'ck_ticket_holds_outcome',
  'ck_orders_total',
  // A ticket marked used with no time is a scan nobody can investigate.
  'ck_tickets_used',
  // A revocation nobody wrote a reason for cannot be acted on later.
  'ck_scanner_devices_revocation',
  // The gate opened and nobody can say for whom.
  'ck_ticket_scans_admitted_has_ticket',
  // A turnstile phone with a wrong clock would otherwise win every offline race, since the
  // earliest scan is the one that admits.
  'ck_ticket_scans_not_after_record',
  // Overselling the last shirt is a race, and a race is not closed by a service check.
  'ck_product_variants_stock',
  'ck_product_variants_price',
  // A movement of nothing makes a ledger longer without making it more true.
  'ck_inventory_movements_delta',
  'ck_inventory_movements_after',
  // A cart belonging to a signed-in supporter *and* a guest token is one two people reach.
  'ck_carts_owner',
  'ck_cart_items_quantity',
  // A percentage over 100 pays the supporter to shop.
  'ck_coupons_value',
  'ck_coupons_window',
  'ck_coupons_redemptions',
  'ck_orders_discount',
  // Collected with no time is a handover nobody can investigate.
  'ck_orders_collected',
  // An order line with both a ticket type and a variant is a row nobody can price; one with
  // neither is a charge for nothing.
  'ck_order_items_subject',
  // Community. A takedown with no reason is one nobody can defend weeks later.
  'ck_posts_body',
  'ck_posts_hidden_reason',
  'ck_posts_counters',
  'ck_comments_body',
  'ck_comments_hidden_reason',
  'ck_comments_counters',
  // A report about both a post and a comment is a row nobody can act on.
  'ck_content_reports_subject',
  'ck_content_reports_resolution',
  // Blocking yourself produces an empty feed nobody can explain.
  'ck_user_blocks_not_self',
  'ck_moderation_events_reason',
  'ck_community_suspensions_reason',
  'ck_community_suspensions_window',
  'ck_blocked_words_severity',
  // Membership. A multiplier below 1 would make membership cost points; 100% off is a free
  // shop. Both are typos with a ledger on the other end of them.
  'ck_membership_tiers_multiplier',
  'ck_membership_tiers_discount',
  'ck_membership_tiers_priority',
  'ck_membership_tiers_price',
  'ck_membership_tiers_duration',
  'ck_memberships_window',
  'ck_memberships_cancelled',
  'ck_season_tickets_issued',
  // An override nobody can review is the same as no gate.
  'ck_ticket_scans_override_reason',
  'ck_password_reset_window',
  // Videos. An http:// stream plays for nobody on Android, and a published video with no
  // date is invisible with nothing saying why.
  'ck_videos_source_url_https',
  'ck_videos_duration',
  'ck_videos_published_at',
];

/**
 * Triggers. Invisible to Prisma and load-bearing: without them the guarantees they enforce
 * live only in a service, and anything reaching the database another way walks past them.
 */
const REQUIRED_TRIGGERS = [
  // Freezes a rules snapshot once it has scored a round, so a later edit cannot rewrite
  // what a past round paid out.
  'trg_prediction_rules_immutable',
  // A balance somebody can quietly rewrite is not a balance a supporter can be shown.
  'trg_loyalty_transactions_append_only',
  // Same rule for stock: when the ledger and the shelf disagree, the ledger is the only
  // thing that can say when they started to.
  'trg_inventory_movements_append_only',
  // A thread that nests without limit is unreadable on a phone and unmoderatable at depth.
  'trg_comments_single_level',
  // Who took this down and on what grounds, weeks later, in front of somebody who disagrees.
  'trg_moderation_events_append_only',
];

const REQUIRED_EXTENSIONS = ['pg_trgm', 'citext'];

async function main(): Promise<void> {
  const problems: string[] = [];

  for (const { table, column } of REQUIRED_COLUMNS) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM information_schema.columns
       WHERE table_name = $1 AND column_name = $2`,
      table,
      column,
    );
    if (Number(rows[0]?.count ?? 0) === 0) {
      problems.push(`missing column ${table}.${column}`);
    }
  }

  for (const index of REQUIRED_INDEXES) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_indexes WHERE indexname = $1`,
      index,
    );
    if (Number(rows[0]?.count ?? 0) === 0) problems.push(`missing index ${index}`);
  }

  for (const constraint of REQUIRED_CONSTRAINTS) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_constraint WHERE conname = $1`,
      constraint,
    );
    if (Number(rows[0]?.count ?? 0) === 0) {
      problems.push(`missing constraint ${constraint}`);
    }
  }

  for (const trigger of REQUIRED_TRIGGERS) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_trigger WHERE tgname = $1`,
      trigger,
    );
    if (Number(rows[0]?.count ?? 0) === 0) problems.push(`missing trigger ${trigger}`);
  }

  for (const extension of REQUIRED_EXTENSIONS) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_extension WHERE extname = $1`,
      extension,
    );
    if (Number(rows[0]?.count ?? 0) === 0) problems.push(`missing extension ${extension}`);
  }

  // A live query, not only catalogue lookups: the objects can exist and still not work,
  // for instance if a generated column's expression references a dropped configuration.
  try {
    await prisma.$queryRawUnsafe(
      `SELECT count(*) FROM article_translations t
       WHERE t.search_vector @@ plainto_tsquery('simple'::regconfig, 'test')`,
    );
  } catch (error) {
    problems.push(
      `search query failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (problems.length > 0) {
    console.error('Schema verification FAILED:');
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error(
      '\nThese objects are not expressible in schema.prisma, so `prisma migrate diff`' +
        '\ndrops them. Restore them in a migration and check the generated SQL before' +
        '\napplying it.',
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Schema verified: ${REQUIRED_COLUMNS.length} generated columns, ` +
      `${REQUIRED_INDEXES.length} indexes, ${REQUIRED_CONSTRAINTS.length} constraints, ` +
      `${REQUIRED_TRIGGERS.length} triggers, ` +
      `${REQUIRED_EXTENSIONS.length} extensions.`,
  );
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
