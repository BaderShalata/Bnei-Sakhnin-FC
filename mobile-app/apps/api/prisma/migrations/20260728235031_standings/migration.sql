-- CreateTable
CREATE TABLE "standing_rows" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "played" INTEGER NOT NULL DEFAULT 0,
    "won" INTEGER NOT NULL DEFAULT 0,
    "drawn" INTEGER NOT NULL DEFAULT 0,
    "lost" INTEGER NOT NULL DEFAULT 0,
    "goals_for" INTEGER NOT NULL DEFAULT 0,
    "goals_against" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "recent_form" TEXT[],
    "points_deducted" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "standing_rows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "standing_rows_season_id_position_idx" ON "standing_rows"("season_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "standing_rows_season_id_team_id_key" ON "standing_rows"("season_id", "team_id");

-- AddForeignKey
ALTER TABLE "standing_rows" ADD CONSTRAINT "standing_rows_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standing_rows" ADD CONSTRAINT "standing_rows_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

