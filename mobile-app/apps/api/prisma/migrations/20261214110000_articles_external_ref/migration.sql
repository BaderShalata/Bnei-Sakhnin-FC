-- Stories read from the club website's news carry the website's post id, so a story is stored
-- once however often it is read, and one the website takes down can be unpublished without
-- touching the stories the club's editors wrote here.
ALTER TABLE "articles" ADD COLUMN "external_ref" VARCHAR(80);

CREATE UNIQUE INDEX "articles_external_ref_key" ON "articles"("external_ref");
