-- AlterTable
ALTER TABLE "articles" DROP COLUMN "cover_image_url",
ADD COLUMN     "cover_image_id" UUID;

