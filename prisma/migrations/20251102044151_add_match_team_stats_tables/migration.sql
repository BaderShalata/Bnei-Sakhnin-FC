-- CreateTable
CREATE TABLE "MatchTeamStats" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "matchId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "provider" "SyncProvider" NOT NULL,
    "externalId" VARCHAR(200) NOT NULL,
    "sourceInstanceId" VARCHAR(64),
    "sourceUpdatedAt" TIMESTAMP(3),
    "expectedGoals" DOUBLE PRECISION,
    "expectedGoalsByShot" DOUBLE PRECISION,
    "goals" INTEGER,
    "assists" INTEGER,
    "passes" INTEGER,
    "accuratePasses" INTEGER,
    "totalScoringAtt" INTEGER,
    "shotsOnTarget" INTEGER,
    "shotsOffTarget" INTEGER,
    "blockedShots" INTEGER,
    "crosses" INTEGER,
    "accurateCrosses" INTEGER,
    "corners" INTEGER,
    "shotsInsideArea" INTEGER,
    "shotsOutsideArea" INTEGER,
    "dribbles" INTEGER,
    "wonDribbles" INTEGER,
    "longBalls" INTEGER,
    "accurateLongBalls" INTEGER,
    "tackles" INTEGER,
    "tacklesSuccess" INTEGER,
    "ballPossessionPct" DOUBLE PRECISION,
    "foulsCommitted" INTEGER,
    "foulsDrawn" INTEGER,
    "duels" INTEGER,
    "duelsWon" INTEGER,
    "offsides" INTEGER,
    "yellowCards" INTEGER,
    "redCards" INTEGER,
    "touchesInOppBox" INTEGER,
    "possWonAtt3rd" INTEGER,
    "bigChances" INTEGER,
    "concededGoals" INTEGER,
    "concededPenalties" INTEGER,
    "concededPenaltiesGoal" INTEGER,
    "savedShotsByGK" INTEGER,
    "threatToGK" INTEGER,
    "cleanSheet" INTEGER,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "MatchTeamStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchPlayerStats" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "matchId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "playerId" UUID,
    "provider" "SyncProvider" NOT NULL,
    "externalId" VARCHAR(200) NOT NULL,
    "sourceInstanceId" VARCHAR(64),
    "sourceUpdatedAt" TIMESTAMP(3),
    "sourcePlayerNumericId" INTEGER,
    "sourcePlayerOptaId" VARCHAR(100),
    "expectedGoals" DOUBLE PRECISION,
    "expectedGoalsByShot" DOUBLE PRECISION,
    "goals" INTEGER,
    "assists" INTEGER,
    "passes" INTEGER,
    "accuratePasses" INTEGER,
    "totalScoringAtt" INTEGER,
    "shotsOnTarget" INTEGER,
    "shotsOffTarget" INTEGER,
    "blockedShots" INTEGER,
    "crosses" INTEGER,
    "accurateCrosses" INTEGER,
    "corners" INTEGER,
    "shotsInsideArea" INTEGER,
    "shotsOutsideArea" INTEGER,
    "dribbles" INTEGER,
    "wonDribbles" INTEGER,
    "longBalls" INTEGER,
    "accurateLongBalls" INTEGER,
    "tackles" INTEGER,
    "tacklesSuccess" INTEGER,
    "ballPossessionPct" DOUBLE PRECISION,
    "foulsCommitted" INTEGER,
    "foulsDrawn" INTEGER,
    "duels" INTEGER,
    "duelsWon" INTEGER,
    "offsides" INTEGER,
    "yellowCards" INTEGER,
    "redCards" INTEGER,
    "minutesPlayed" INTEGER,
    "subIn" INTEGER,
    "subOut" INTEGER,
    "touchesInOppBox" INTEGER,
    "possWonAtt3rd" INTEGER,
    "bigChances" INTEGER,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "MatchPlayerStats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchTeamStats_matchId_idx" ON "MatchTeamStats"("matchId");

-- CreateIndex
CREATE INDEX "MatchTeamStats_teamId_idx" ON "MatchTeamStats"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchTeamStats_provider_externalId_key" ON "MatchTeamStats"("provider", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchTeamStats_matchId_teamId_provider_key" ON "MatchTeamStats"("matchId", "teamId", "provider");

-- CreateIndex
CREATE INDEX "MatchPlayerStats_matchId_idx" ON "MatchPlayerStats"("matchId");

-- CreateIndex
CREATE INDEX "MatchPlayerStats_teamId_idx" ON "MatchPlayerStats"("teamId");

-- CreateIndex
CREATE INDEX "MatchPlayerStats_playerId_idx" ON "MatchPlayerStats"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchPlayerStats_provider_externalId_key" ON "MatchPlayerStats"("provider", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchPlayerStats_matchId_teamId_sourcePlayerNumericId_provi_key" ON "MatchPlayerStats"("matchId", "teamId", "sourcePlayerNumericId", "provider");

-- AddForeignKey
ALTER TABLE "MatchTeamStats" ADD CONSTRAINT "MatchTeamStats_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchTeamStats" ADD CONSTRAINT "MatchTeamStats_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchPlayerStats" ADD CONSTRAINT "MatchPlayerStats_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchPlayerStats" ADD CONSTRAINT "MatchPlayerStats_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchPlayerStats" ADD CONSTRAINT "MatchPlayerStats_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;
