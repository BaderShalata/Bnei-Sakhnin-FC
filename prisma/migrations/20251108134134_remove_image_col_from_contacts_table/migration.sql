/*
  Warnings:

  - You are about to drop the column `image` on the `ContactSubmission` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ContactSubmission" DROP COLUMN "image",
ADD COLUMN     "imageMediaId" UUID;

-- AddForeignKey
ALTER TABLE "ContactSubmission" ADD CONSTRAINT "ContactSubmission_imageMediaId_fkey" FOREIGN KEY ("imageMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
