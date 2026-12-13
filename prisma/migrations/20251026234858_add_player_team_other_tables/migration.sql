-- CreateTable
CREATE TABLE "League" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "externalNumericId" INTEGER NOT NULL,
    "optaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "League_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Stadium" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "externalNumericId" INTEGER NOT NULL,
    "mongoObjectId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Stadium_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Season" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "startYear" INTEGER,
    "endYear" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Season_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Team" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "externalNumericId" INTEGER,
    "mongoObjectId" TEXT,
    "optaId" TEXT,
    "name" JSONB,
    "fullName" JSONB,
    "sponsorName" JSONB,
    "coachName" JSONB,
    "primaryColor" VARCHAR(9),
    "secondaryColor" VARCHAR(9),
    "goalieColor" VARCHAR(9),
    "playerColor" VARCHAR(9),
    "logoUrl" TEXT,
    "coverImgUrl" TEXT,
    "logoMediaId" UUID,
    "homeStadiumId" UUID,
    "currentLeagueId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),
    "mediaId" UUID,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamSeasonLeague" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "teamId" UUID NOT NULL,
    "seasonId" UUID NOT NULL,
    "leagueId" UUID NOT NULL,

    CONSTRAINT "TeamSeasonLeague_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "League_externalNumericId_key" ON "League"("externalNumericId");

-- CreateIndex
CREATE UNIQUE INDEX "League_optaId_key" ON "League"("optaId");

-- CreateIndex
CREATE UNIQUE INDEX "Stadium_externalNumericId_key" ON "Stadium"("externalNumericId");

-- CreateIndex
CREATE UNIQUE INDEX "Stadium_mongoObjectId_key" ON "Stadium"("mongoObjectId");

-- CreateIndex
CREATE UNIQUE INDEX "Season_code_key" ON "Season"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Team_externalNumericId_key" ON "Team"("externalNumericId");

-- CreateIndex
CREATE UNIQUE INDEX "Team_mongoObjectId_key" ON "Team"("mongoObjectId");

-- CreateIndex
CREATE UNIQUE INDEX "Team_optaId_key" ON "Team"("optaId");

-- CreateIndex
CREATE INDEX "Team_currentLeagueId_idx" ON "Team"("currentLeagueId");

-- CreateIndex
CREATE INDEX "Team_homeStadiumId_idx" ON "Team"("homeStadiumId");

-- CreateIndex
CREATE INDEX "Team_logoMediaId_idx" ON "Team"("logoMediaId");

-- CreateIndex
CREATE INDEX "TeamSeasonLeague_leagueId_idx" ON "TeamSeasonLeague"("leagueId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamSeasonLeague_teamId_seasonId_key" ON "TeamSeasonLeague"("teamId", "seasonId");

-- CreateIndex
CREATE INDEX "Player_nationalityCountryId_idx" ON "Player"("nationalityCountryId");

-- CreateIndex
CREATE INDEX "Player_profileImageMediaId_idx" ON "Player"("profileImageMediaId");

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_logoMediaId_fkey" FOREIGN KEY ("logoMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_homeStadiumId_fkey" FOREIGN KEY ("homeStadiumId") REFERENCES "Stadium"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_currentLeagueId_fkey" FOREIGN KEY ("currentLeagueId") REFERENCES "League"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeasonLeague" ADD CONSTRAINT "TeamSeasonLeague_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeasonLeague" ADD CONSTRAINT "TeamSeasonLeague_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeasonLeague" ADD CONSTRAINT "TeamSeasonLeague_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
