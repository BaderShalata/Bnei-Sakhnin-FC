-- CreateEnum
CREATE TYPE "MatchEventType" AS ENUM ('goal', 'own_goal', 'penalty_scored', 'penalty_missed', 'yellow_card', 'second_yellow', 'red_card', 'substitution', 'var_review', 'period_start', 'period_end');

-- CreateTable
CREATE TABLE "match_events" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "type" "MatchEventType" NOT NULL,
    "minute" INTEGER NOT NULL,
    "stoppage_minute" INTEGER,
    "team_id" UUID,
    "player_id" UUID,
    "related_player_id" UUID,
    "note" VARCHAR(200),
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),
    "deleted_reason" VARCHAR(200),

    CONSTRAINT "match_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_lineup_entries" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "player_id" UUID,
    "player_name" VARCHAR(120),
    "squad_number" INTEGER,
    "is_starting" BOOLEAN NOT NULL DEFAULT true,
    "is_captain" BOOLEAN NOT NULL DEFAULT false,
    "position" VARCHAR(20),

    CONSTRAINT "match_lineup_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_team_stats" (
    "match_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "possession_percent" INTEGER,
    "shots" INTEGER,
    "shots_on_target" INTEGER,
    "corners" INTEGER,
    "fouls" INTEGER,
    "offsides" INTEGER,
    "yellow_cards" INTEGER,
    "red_cards" INTEGER,

    CONSTRAINT "match_team_stats_pkey" PRIMARY KEY ("match_id","team_id")
);

-- CreateIndex
CREATE INDEX "match_events_match_id_minute_idx" ON "match_events"("match_id", "minute");

-- CreateIndex
CREATE INDEX "match_lineup_entries_match_id_team_id_is_starting_idx" ON "match_lineup_entries"("match_id", "team_id", "is_starting");

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_lineup_entries" ADD CONSTRAINT "match_lineup_entries_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_team_stats" ADD CONSTRAINT "match_team_stats_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

