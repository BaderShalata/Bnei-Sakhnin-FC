-- A video's length becomes optional.
--
-- The club website's highlights are the app's Videos tab (modules/football/club-site-feed),
-- and many of them have no length: the website's editors leave it blank, and its YouTube
-- import stores none when YouTube does not report one. The website shows those highlights
-- anyway, and the importer used to leave them out, so the app's list was shorter than the
-- website's with nothing saying why. A video without a length now shows without one.
--
-- A length that is given must still be positive: zero or less is a typo, as before. The
-- admin form still asks for one, since a video entered here is a stream the club hosts.
ALTER TABLE "videos" ALTER COLUMN "duration_seconds" DROP NOT NULL;

ALTER TABLE "videos" DROP CONSTRAINT "ck_videos_duration";
ALTER TABLE "videos" ADD CONSTRAINT "ck_videos_duration" CHECK (
    "duration_seconds" IS NULL OR "duration_seconds" > 0
);
