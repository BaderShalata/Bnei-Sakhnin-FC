import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {Prisma} from "@/generated/prisma/client";

/* Typed args for MediaUploadProcess with the first active rule included */
export const mediaUploadProcessArgs = {
    include: {
        mediaUploadProcessRule: {
            where: { throughDate: null },
            orderBy: { createdAt: "asc" },
            take: 1,
        },
    },
} satisfies Prisma.MediaUploadProcessDefaultArgs;

export type MediaUploadProcessWithRelations = Prisma.MediaUploadProcessGetPayload<typeof mediaUploadProcessArgs>;

class MediaUploadProcessQueries {
    async getByKey(
        processKey: string,
        tx?: Prisma.TransactionClient
    ): Promise<MediaUploadProcessWithRelations | null> {
        return (
            (await withPrisma(() => {
                if (tx) {
                    return tx.mediaUploadProcess.findFirst({
                        where: {processKey},
                        ...mediaUploadProcessArgs,
                    });
                }
                return (
                    prisma?.mediaUploadProcess.findFirst({
                        where: {processKey},
                        ...mediaUploadProcessArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }
}

export default MediaUploadProcessQueries;
