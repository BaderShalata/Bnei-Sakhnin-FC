-- Videos imported from the club website's highlights carry the website's id, so a highlight
-- is stored once however often it is read, and one the website takes down can be unpublished
-- without touching videos the club's editors uploaded here.
ALTER TABLE "videos" ADD COLUMN "external_ref" VARCHAR(80);

CREATE UNIQUE INDEX "videos_external_ref_key" ON "videos"("external_ref");
