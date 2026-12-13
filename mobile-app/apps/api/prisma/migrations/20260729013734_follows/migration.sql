-- CreateTable
CREATE TABLE "player_follows" (
    "user_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_follows_pkey" PRIMARY KEY ("user_id","player_id")
);

-- CreateIndex
CREATE INDEX "player_follows_player_id_idx" ON "player_follows"("player_id");

-- AddForeignKey
ALTER TABLE "player_follows" ADD CONSTRAINT "player_follows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_follows" ADD CONSTRAINT "player_follows_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

