-- CreateEnum
CREATE TYPE "SyncProvider" AS ENUM ('BAMBOO', 'OPTA', 'MANUAL');

-- CreateTable
CREATE TABLE "PlayerSyncMeta" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "playerId" UUID NOT NULL,
    "provider" "SyncProvider" NOT NULL,
    "externalId" TEXT NOT NULL,
    "disabledAutoSync" BOOLEAN NOT NULL DEFAULT false,
    "fieldLocks" JSONB NOT NULL DEFAULT '{}',
    "lastSnapshot" JSONB,
    "lastExternal" JSONB,
    "lastImportedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "PlayerSyncMeta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlayerSyncMeta_playerId_idx" ON "PlayerSyncMeta"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerSyncMeta_provider_externalId_key" ON "PlayerSyncMeta"("provider", "externalId");

-- AddForeignKey
ALTER TABLE "PlayerSyncMeta" ADD CONSTRAINT "PlayerSyncMeta_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
