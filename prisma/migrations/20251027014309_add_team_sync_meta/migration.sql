-- CreateTable
CREATE TABLE "TeamSyncMeta" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "teamId" UUID NOT NULL,
    "provider" "SyncProvider" NOT NULL,
    "externalId" TEXT NOT NULL,
    "disabledAutoSync" BOOLEAN NOT NULL DEFAULT false,
    "fieldLocks" JSONB NOT NULL DEFAULT '{}',
    "lastSnapshot" JSONB,
    "lastExternal" JSONB,
    "lastImportedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "TeamSyncMeta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeamSyncMeta_teamId_idx" ON "TeamSyncMeta"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamSyncMeta_provider_externalId_key" ON "TeamSyncMeta"("provider", "externalId");

-- AddForeignKey
ALTER TABLE "TeamSyncMeta" ADD CONSTRAINT "TeamSyncMeta_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
