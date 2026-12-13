ALTER TYPE "HighlightVideoSource" ADD VALUE IF NOT EXISTS 'FACEBOOK';
CREATE TABLE "VideoCategory" (
 "id" UUID NOT NULL DEFAULT gen_random_uuid(), "name" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3),
 CONSTRAINT "VideoCategory_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "MatchHighlight" ADD COLUMN "categoryId" UUID, ADD COLUMN "facebookUrl" VARCHAR(2048);
CREATE INDEX "MatchHighlight_categoryId_idx" ON "MatchHighlight"("categoryId");
ALTER TABLE "MatchHighlight" ADD CONSTRAINT "MatchHighlight_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "VideoCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO "VideoCategory" ("id", "name") VALUES
 ('f05822eb-5be6-4651-9d1a-860e81ad06e1', '{"ara":"لقطات مباراة","heb":"תקצירי משחקים","eng":"Match highlights"}'),
 ('f05822eb-5be6-4651-9d1a-860e81ad06e2', '{"ara":"مقابلات","heb":"ראיונות","eng":"Interviews"}');
