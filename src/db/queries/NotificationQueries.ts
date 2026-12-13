import withPrisma from "@/custom_utils/prismaUtil";
import prisma from "@/custom_utils/prisma";
import {$Enums, Notification, Prisma} from "@/generated/prisma/client";
import NotificationType = $Enums.NotificationType;

/**
 * Normalize arbitrary input to a Prisma JSON input.
 * - undefined -> Prisma.DbNull            (omit / set DB NULL on nullable JSON)
 * - null      -> Prisma.JsonNull          ("null" stored as JSON null)
 * - object/array/primitive -> as-is (validated at runtime by Prisma)
 */
function normalizeJsonInput(
    value: unknown
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
    if (value === undefined) return Prisma.DbNull;
    if (value === null) return Prisma.JsonNull;
    return value as Prisma.InputJsonValue;
}

class NotificationQueries {
    async createNotification(
        {
            notificationType,
            additionalData,
            maxReceiptPeriod,
        }: {
            notificationType: NotificationType;
            /** Accept anything; we'll normalize it to Prisma's JSON input */
            additionalData?: unknown;
            maxReceiptPeriod: Date | null;
        }): Promise<Notification | null> {
        try {
            const additionalDataInput = normalizeJsonInput(additionalData);

            return await withPrisma(async () => {
                return prisma.notification.create({
                    data: {
                        notificationType,
                        additionalData: additionalDataInput,
                        status: null,
                        maxReceiptPeriod,
                    },
                });
            });
        } catch (error) {
            console.error("Error while saving Notification:", error);
            return null;
        }
    }
}

export default NotificationQueries;
