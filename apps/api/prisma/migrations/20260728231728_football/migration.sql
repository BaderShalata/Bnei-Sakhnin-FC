-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('scheduled', 'live', 'half_time', 'finished', 'postponed', 'cancelled');

-- CreateTable
CREATE TABLE "competitions" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "external_ref" VARCHAR(60),

    CONSTRAINT "competitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_translations" (
    "competition_id" UUID NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "name" VARCHAR(120) NOT NULL,

    CONSTRAINT "competition_translations_pkey" PRIMARY KEY ("competition_id","locale")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL,
    "competition_id" UUID NOT NULL,
    "label" VARCHAR(20) NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "starts_on" DATE,
    "ends_on" DATE,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "crest_url" TEXT,
    "external_ref" VARCHAR(60),
    "is_club" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_translations" (
    "team_id" UUID NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "short_name" VARCHAR(30) NOT NULL,

    CONSTRAINT "team_translations_pkey" PRIMARY KEY ("team_id","locale")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "home_team_id" UUID NOT NULL,
    "away_team_id" UUID NOT NULL,
    "kickoff_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "MatchStatus" NOT NULL DEFAULT 'scheduled',
    "home_score" INTEGER,
    "away_score" INTEGER,
    "minute" INTEGER,
    "venue_name" VARCHAR(120),
    "round" VARCHAR(40),
    "external_ref" VARCHAR(60),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "competitions_slug_key" ON "competitions"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "competitions_external_ref_key" ON "competitions"("external_ref");

-- CreateIndex
CREATE INDEX "seasons_is_current_idx" ON "seasons"("is_current");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_competition_id_label_key" ON "seasons"("competition_id", "label");

-- CreateIndex
CREATE UNIQUE INDEX "teams_slug_key" ON "teams"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "teams_external_ref_key" ON "teams"("external_ref");

-- CreateIndex
CREATE INDEX "teams_is_club_idx" ON "teams"("is_club");

-- CreateIndex
CREATE UNIQUE INDEX "matches_external_ref_key" ON "matches"("external_ref");

-- CreateIndex
CREATE INDEX "matches_kickoff_at_idx" ON "matches"("kickoff_at");

-- CreateIndex
CREATE INDEX "matches_status_kickoff_at_idx" ON "matches"("status", "kickoff_at");

-- CreateIndex
CREATE INDEX "matches_season_id_kickoff_at_idx" ON "matches"("season_id", "kickoff_at");

-- AddForeignKey
ALTER TABLE "competition_translations" ADD CONSTRAINT "competition_translations_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_translations" ADD CONSTRAINT "team_translations_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_home_team_id_fkey" FOREIGN KEY ("home_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_away_team_id_fkey" FOREIGN KEY ("away_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A team cannot play itself. Prisma cannot express this; without it a bad import
-- silently creates a fixture that renders as "Sakhnin 0 - 0 Sakhnin".
ALTER TABLE "matches"
  ADD CONSTRAINT chk_matches_distinct_teams
  CHECK (home_team_id <> away_team_id);

-- A finished match must have both scores, and a scheduled one must have neither.
-- Half a scoreline is how "1 - null" reaches a supporter's home screen.
ALTER TABLE "matches"
  ADD CONSTRAINT chk_matches_score_consistency
  CHECK (
    (status = 'finished' AND home_score IS NOT NULL AND away_score IS NOT NULL)
    OR (status <> 'finished' AND ((home_score IS NULL) = (away_score IS NULL)))
  );
