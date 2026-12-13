-- CreateTable
CREATE TABLE "LeagueStanding" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "leagueId" UUID NOT NULL,
    "seasonId" UUID NOT NULL,
    "stage" "MatchStageType" NOT NULL DEFAULT 'REGULAR_SEASON',
    "teamId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,
    "gamesCount" INTEGER NOT NULL,
    "wins" INTEGER NOT NULL,
    "draws" INTEGER NOT NULL,
    "losses" INTEGER NOT NULL,
    "goalsFor" INTEGER NOT NULL,
    "goalsAgainst" INTEGER NOT NULL,
    "goalDiff" INTEGER NOT NULL,
    "penaltyPoints" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "LeagueStanding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeagueStanding_leagueId_seasonId_stage_position_idx" ON "LeagueStanding"("leagueId", "seasonId", "stage", "position");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueStanding_leagueId_seasonId_stage_teamId_key" ON "LeagueStanding"("leagueId", "seasonId", "stage", "teamId");

-- AddForeignKey
ALTER TABLE "LeagueStanding" ADD CONSTRAINT "LeagueStanding_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueStanding" ADD CONSTRAINT "LeagueStanding_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueStanding" ADD CONSTRAINT "LeagueStanding_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
