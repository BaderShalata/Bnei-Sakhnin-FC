-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('pending', 'ready', 'rejected');

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "storage_key" VARCHAR(200) NOT NULL,
    "status" "MediaStatus" NOT NULL DEFAULT 'pending',
    "declared_mime_type" VARCHAR(80) NOT NULL,
    "detected_mime_type" VARCHAR(80),
    "size_bytes" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "alt_text_ar" VARCHAR(300),
    "alt_text_he" VARCHAR(300),
    "alt_text_en" VARCHAR(300),
    "uploaded_by_user_id" UUID,
    "rejected_reason" VARCHAR(200),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMPTZ(3),

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

-- CreateIndex
CREATE INDEX "media_assets_status_created_at_idx" ON "media_assets"("status", "created_at");

