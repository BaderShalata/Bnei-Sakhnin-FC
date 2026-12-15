-- The squad read from the club website (modules/football/club-site-feed) carries two more
-- things its Players page and player pages show.
--
-- A player's detailed position, which the website writes on each player's card (Centre Back,
-- Right Back, Striker): one of the sixteen the website has, its own PlayerPosition enum. Null
-- where the website has none, and for a player entered here.
--
-- And each country's name in each language, as the website writes it, so a player's
-- nationality can be shown by name. `players.nationality` keeps the ISO code it has always
-- held; the names are copied from the website's own countries by the squad import, for the
-- countries its players play for. No foreign key from players: a code entered in our admin
-- need not have a name here, and is then shown without one.

-- CreateEnum
CREATE TYPE "PlayerDetailedPosition" AS ENUM ('GK', 'RB', 'RWB', 'CB', 'LB', 'LWB', 'DM', 'CM', 'AM', 'RM', 'LM', 'RW', 'LW', 'SS', 'ST', 'CF');

-- AlterTable
ALTER TABLE "players" ADD COLUMN "detailed_position" "PlayerDetailedPosition";

-- CreateTable
CREATE TABLE "countries" (
    "code" VARCHAR(2) NOT NULL,
    "name_ar" VARCHAR(100),
    "name_he" VARCHAR(100),
    "name_en" VARCHAR(100),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("code")
);
