-- DropIndex
DROP INDEX "idx_article_translations_search";

-- DropIndex
DROP INDEX "idx_article_translations_title_trgm";

-- DropIndex
DROP INDEX "idx_player_translations_name_trgm";

-- DropIndex
DROP INDEX "idx_player_translations_search";

-- AlterTable
ALTER TABLE "article_translations" DROP COLUMN "search_vector";

-- AlterTable
ALTER TABLE "player_translations" DROP COLUMN "search_vector";

-- AlterTable
ALTER TABLE "players" ADD COLUMN     "photo_asset_id" UUID,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN     "photo_asset_id" UUID;

