-- CreateEnum
CREATE TYPE "SlideActionType" AS ENUM ('NONE', 'POST', 'URL');

-- CreateEnum
CREATE TYPE "PlayerRole" AS ENUM ('GK', 'DF', 'MF', 'FW');

-- CreateEnum
CREATE TYPE "PlayerPosition" AS ENUM ('GK', 'RB', 'RWB', 'CB', 'LB', 'LWB', 'DM', 'CM', 'AM', 'RM', 'LM', 'RW', 'LW', 'SS', 'ST', 'CF');

-- CreateEnum
CREATE TYPE "PreferredFoot" AS ENUM ('RIGHT', 'LEFT', 'BOTH');

-- CreateEnum
CREATE TYPE "PostStatus" AS ENUM ('DRAFT', 'REVIEW', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PostVisibility" AS ENUM ('PUBLIC', 'UNLISTED', 'PRIVATE');

-- CreateEnum
CREATE TYPE "PostType" AS ENUM ('NEWS', 'ARTICLE', 'MATCH_REPORT', 'TRANSFER', 'INTERVIEW');

-- CreateEnum
CREATE TYPE "HighlightVideoSource" AS ENUM ('YOUTUBE', 'MEDIA');

-- CreateTable
CREATE TABLE "Slider" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(64) NOT NULL,
    "name" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Slider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SliderSlide" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sliderId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "visibleFrom" TIMESTAMP(3),
    "visibleTo" TIMESTAMP(3),
    "imageMediaId" UUID,
    "imageUrl" VARCHAR(2048),
    "title" JSONB,
    "highlight" JSONB,
    "actionLabel" JSONB,
    "actionType" "SlideActionType" NOT NULL DEFAULT 'NONE',
    "postId" UUID,
    "href" VARCHAR(2048),
    "openInNewTab" BOOLEAN NOT NULL DEFAULT false,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "SliderSlide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostCategory" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(64) NOT NULL,
    "name" JSONB,
    "description" JSONB,
    "createdByUserId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "PostCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Post" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "type" "PostType" NOT NULL DEFAULT 'NEWS',
    "status" "PostStatus" NOT NULL DEFAULT 'DRAFT',
    "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "pinnedOrder" INTEGER,
    "title" JSONB,
    "summary" JSONB,
    "content" JSONB,
    "slug" JSONB,
    "slugKey" VARCHAR(160),
    "heroImageMediaId" UUID,
    "heroImageUrl" VARCHAR(2048),
    "authorUserId" UUID,
    "authorName" VARCHAR(160),
    "sourceName" VARCHAR(160),
    "sourceUrl" VARCHAR(2048),
    "metaTitle" JSONB,
    "metaDescription" JSONB,
    "publishedAt" TIMESTAMP(3),
    "scheduledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "readingTimeMin" INTEGER,
    "categoryId" UUID,
    "createdByUserId" UUID NOT NULL,

    CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchHighlight" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" JSONB,
    "highlight" JSONB,
    "slug" JSONB,
    "slugKey" VARCHAR(160),
    "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "pinnedOrder" INTEGER,
    "coverMediaId" UUID,
    "videoSource" "HighlightVideoSource" NOT NULL DEFAULT 'YOUTUBE',
    "youtubeUrl" VARCHAR(2048),
    "videoMediaId" UUID,
    "eventDate" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "durationSeconds" INTEGER,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "postId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "MatchHighlight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "slug" JSONB,
    "slugKey" VARCHAR(160),
    "biography" JSONB,
    "profileImageMediaId" UUID,
    "profileImageUrl" VARCHAR(2048),
    "role" "PlayerRole",
    "positionPrimary" "PlayerPosition",
    "positionSecondary" "PlayerPosition",
    "shirtNumber" INTEGER,
    "preferredFoot" "PreferredFoot",
    "dateOfBirth" TIMESTAMP(3),
    "heightCm" INTEGER,
    "weightKg" INTEGER,
    "nationalityCountryId" UUID,
    "joinedAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),
    "status" "PostStatus" NOT NULL DEFAULT 'PUBLISHED',
    "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "pinnedOrder" INTEGER,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Slider_key_key" ON "Slider"("key");

-- CreateIndex
CREATE INDEX "SliderSlide_sliderId_idx" ON "SliderSlide"("sliderId");

-- CreateIndex
CREATE INDEX "SliderSlide_sortOrder_idx" ON "SliderSlide"("sortOrder");

-- CreateIndex
CREATE INDEX "SliderSlide_actionType_idx" ON "SliderSlide"("actionType");

-- CreateIndex
CREATE INDEX "SliderSlide_postId_idx" ON "SliderSlide"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "SliderSlide_sliderId_sortOrder_key" ON "SliderSlide"("sliderId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "PostCategory_key_key" ON "PostCategory"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Post_slugKey_key" ON "Post"("slugKey");

-- CreateIndex
CREATE INDEX "Post_status_publishedAt_idx" ON "Post"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Post_type_isFeatured_idx" ON "Post"("type", "isFeatured");

-- CreateIndex
CREATE INDEX "Post_pinnedOrder_idx" ON "Post"("pinnedOrder");

-- CreateIndex
CREATE UNIQUE INDEX "MatchHighlight_slugKey_key" ON "MatchHighlight"("slugKey");

-- CreateIndex
CREATE INDEX "MatchHighlight_isFeatured_pinnedOrder_idx" ON "MatchHighlight"("isFeatured", "pinnedOrder");

-- CreateIndex
CREATE INDEX "MatchHighlight_eventDate_idx" ON "MatchHighlight"("eventDate");

-- CreateIndex
CREATE UNIQUE INDEX "Player_slugKey_key" ON "Player"("slugKey");

-- CreateIndex
CREATE INDEX "Player_status_publishedAt_idx" ON "Player"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Player_role_positionPrimary_idx" ON "Player"("role", "positionPrimary");

-- CreateIndex
CREATE INDEX "Player_shirtNumber_idx" ON "Player"("shirtNumber");

-- AddForeignKey
ALTER TABLE "SliderSlide" ADD CONSTRAINT "SliderSlide_sliderId_fkey" FOREIGN KEY ("sliderId") REFERENCES "Slider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SliderSlide" ADD CONSTRAINT "SliderSlide_imageMediaId_fkey" FOREIGN KEY ("imageMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SliderSlide" ADD CONSTRAINT "SliderSlide_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostCategory" ADD CONSTRAINT "PostCategory_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_heroImageMediaId_fkey" FOREIGN KEY ("heroImageMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PostCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchHighlight" ADD CONSTRAINT "MatchHighlight_coverMediaId_fkey" FOREIGN KEY ("coverMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchHighlight" ADD CONSTRAINT "MatchHighlight_videoMediaId_fkey" FOREIGN KEY ("videoMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchHighlight" ADD CONSTRAINT "MatchHighlight_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_profileImageMediaId_fkey" FOREIGN KEY ("profileImageMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_nationalityCountryId_fkey" FOREIGN KEY ("nationalityCountryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;
