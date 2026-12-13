-- CreateEnum
CREATE TYPE "PlayerPosition" AS ENUM ('goalkeeper', 'defender', 'midfielder', 'forward');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('head_coach', 'assistant_coach', 'goalkeeping_coach', 'fitness_coach', 'physiotherapist', 'analyst', 'manager');

-- CreateTable
CREATE TABLE "players" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "team_id" UUID NOT NULL,
    "squad_number" INTEGER,
    "position" "PlayerPosition" NOT NULL,
    "photo_url" TEXT,
    "date_of_birth" DATE,
    "nationality" VARCHAR(2),
    "height_cm" INTEGER,
    "appearances" INTEGER NOT NULL DEFAULT 0,
    "goals" INTEGER NOT NULL DEFAULT 0,
    "assists" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "joined_on" DATE,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_translations" (
    "player_id" UUID NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "short_name" VARCHAR(60) NOT NULL,
    "biography" TEXT,

    CONSTRAINT "player_translations_pkey" PRIMARY KEY ("player_id","locale")
);

-- CreateTable
CREATE TABLE "staff_members" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "team_id" UUID NOT NULL,
    "role" "StaffRole" NOT NULL,
    "photo_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "staff_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_member_translations" (
    "staff_member_id" UUID NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "role_name" VARCHAR(80) NOT NULL,

    CONSTRAINT "staff_member_translations_pkey" PRIMARY KEY ("staff_member_id","locale")
);

-- CreateIndex
CREATE UNIQUE INDEX "players_slug_key" ON "players"("slug");

-- CreateIndex
CREATE INDEX "players_team_id_is_active_position_squad_number_idx" ON "players"("team_id", "is_active", "position", "squad_number");

-- CreateIndex
CREATE UNIQUE INDEX "staff_members_slug_key" ON "staff_members"("slug");

-- CreateIndex
CREATE INDEX "staff_members_team_id_is_active_sort_order_idx" ON "staff_members"("team_id", "is_active", "sort_order");

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_translations" ADD CONSTRAINT "player_translations_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_member_translations" ADD CONSTRAINT "staff_member_translations_staff_member_id_fkey" FOREIGN KEY ("staff_member_id") REFERENCES "staff_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

