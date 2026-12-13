-- CreateEnum
CREATE TYPE "MatchStatusType" AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED', 'POSTPONED', 'CANCELLED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "MatchStageType" AS ENUM ('REGULAR_SEASON', 'PLAYOFFS', 'CUP', 'QUALIFICATION', 'CHAMPIONSHIP_ROUND', 'RELEGATION_ROUND', 'UNKNOWN');

-- CreateTable
CREATE TABLE "MatchRound" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "leagueId" UUID NOT NULL,
    "seasonId" UUID NOT NULL,
    "stage" "MatchStageType" NOT NULL DEFAULT 'REGULAR_SEASON',
    "stageRaw" VARCHAR(80),
    "roundNumber" INTEGER NOT NULL,
    "name" VARCHAR(40),
    "startDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "MatchRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "externalNumericId" INTEGER NOT NULL,
    "optaId" TEXT,
    "leagueId" UUID NOT NULL,
    "seasonId" UUID NOT NULL,
    "roundId" UUID,
    "stage" "MatchStageType" NOT NULL DEFAULT 'REGULAR_SEASON',
    "stageRaw" VARCHAR(80),
    "dateUtc" TIMESTAMP(3),
    "localDate" VARCHAR(20),
    "localHour" VARCHAR(10),
    "dayOfWeek" INTEGER,
    "stadiumId" UUID,
    "homeTeamId" UUID NOT NULL,
    "awayTeamId" UUID NOT NULL,
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "status" "MatchStatusType" NOT NULL DEFAULT 'UNKNOWN',
    "statusRaw" INTEGER,
    "currentMinute" INTEGER,
    "instanceId" VARCHAR(40),
    "engineUrl" VARCHAR(2048),
    "additionalData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchSyncMeta" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "matchId" UUID NOT NULL,
    "provider" "SyncProvider" NOT NULL,
    "externalId" TEXT NOT NULL,
    "disabledAutoSync" BOOLEAN NOT NULL DEFAULT false,
    "fieldLocks" JSONB NOT NULL DEFAULT '{}',
    "lastSnapshot" JSONB,
    "lastExternal" JSONB,
    "lastImportedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "MatchSyncMeta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchRound_leagueId_seasonId_idx" ON "MatchRound"("leagueId", "seasonId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchRound_leagueId_seasonId_stage_roundNumber_key" ON "MatchRound"("leagueId", "seasonId", "stage", "roundNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Match_externalNumericId_key" ON "Match"("externalNumericId");

-- CreateIndex
CREATE UNIQUE INDEX "Match_optaId_key" ON "Match"("optaId");

-- CreateIndex
CREATE INDEX "Match_leagueId_seasonId_roundId_idx" ON "Match"("leagueId", "seasonId", "roundId");

-- CreateIndex
CREATE INDEX "Match_homeTeamId_awayTeamId_dateUtc_idx" ON "Match"("homeTeamId", "awayTeamId", "dateUtc");

-- CreateIndex
CREATE INDEX "MatchSyncMeta_matchId_idx" ON "MatchSyncMeta"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchSyncMeta_provider_externalId_key" ON "MatchSyncMeta"("provider", "externalId");

-- AddForeignKey
ALTER TABLE "MatchRound" ADD CONSTRAINT "MatchRound_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchRound" ADD CONSTRAINT "MatchRound_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "MatchRound"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_stadiumId_fkey" FOREIGN KEY ("stadiumId") REFERENCES "Stadium"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_homeTeamId_fkey" FOREIGN KEY ("homeTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_awayTeamId_fkey" FOREIGN KEY ("awayTeamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchSyncMeta" ADD CONSTRAINT "MatchSyncMeta_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
