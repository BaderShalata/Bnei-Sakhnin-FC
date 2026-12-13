-- CreateEnum
CREATE TYPE "public"."NotificationStatus" AS ENUM ('PROCESSING', 'SENT', 'EXPIRED', 'FAILED');

-- CreateTable
CREATE TABLE "public"."Notification" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "notificationType" "public"."NotificationType" NOT NULL,
    "additionalData" JSONB,
    "status" "public"."NotificationStatus",
    "maxReceiptPeriod" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
