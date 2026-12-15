-- Players read from the club website's squad (modules/football/club-site-feed) carry the
-- website's id for the player, so a player is stored once however often the squad is read, a
-- player the website stops listing can be taken off the squad without touching the players the
-- club's staff entered here, and a player the website lists again comes back as the same row,
-- with their followers and poll history.
--
-- A column of its own rather than `external_ref`, which stays the live data feed's
-- (API-Football) id for the player: a player can have both, and the feed's goals and cards are
-- credited through it.
ALTER TABLE "players" ADD COLUMN "club_site_id" UUID;

CREATE UNIQUE INDEX "players_club_site_id_key" ON "players"("club_site_id");
