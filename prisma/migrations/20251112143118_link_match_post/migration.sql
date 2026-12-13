-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "matchId" UUID;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE SET NULL ON UPDATE CASCADE;
