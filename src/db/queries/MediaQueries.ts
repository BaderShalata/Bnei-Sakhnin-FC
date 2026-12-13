import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {$Enums, Prisma} from "@/generated/prisma/client";
import type {MediaFileViewModel} from "@nextjs-shared/shared";
import type {MediaData, MediaDetailsModel} from "@/models/core/mediaModels";
import UserMediaPurpose = $Enums.UserMediaPurpose;

/* Typed args: always include Server relation */
export const mediaArgs = {
    include: {server: true},
} satisfies Prisma.MediaDefaultArgs;

export type MediaWithRelations = Prisma.MediaGetPayload<typeof mediaArgs>;


class MediaQueries {
    async findMediaById(
        mediaId: string,
        tx?: Prisma.TransactionClient
    ): Promise<MediaWithRelations | null> {
        return (
            (await withPrisma(() => {
                const client = tx ?? prisma;
                return (
                    client?.media.findUnique({
                        where: {id: mediaId},
                        ...mediaArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async updateThroughDate(
        mediaId: string,
        date: Date,
        tx?: Prisma.TransactionClient
    ): Promise<MediaWithRelations | null> {
        return (
            (await withPrisma(() => {
                const client = tx ?? prisma;
                return (
                    client?.media.update({
                        where: {id: mediaId},
                        data: {throughDate: date},
                        ...mediaArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async create(
        {
            url,
            filename,
            fileExtension,
            mimeType,
            type,
            size,
            order,
            details,
            tags,
            serverId,
            parentId,
            uploadedByUserId,
            mediaUploadProcessRuleId,
        }: MediaData & { details?: MediaDetailsModel },
        tx?: Prisma.TransactionClient
    ): Promise<MediaWithRelations | null> {
        return (
            (await withPrisma(() => {
                const client = tx ?? prisma;
                return (
                    client?.media.create({
                        data: {
                            url,
                            filename,
                            fileExtension,
                            mimeType,
                            type,
                            size: size ?? 0,
                            order: order ?? 0,
                            details: details ? JSON.parse(JSON.stringify(details)) : undefined,
                            tags,
                            serverId,
                            parentId,
                            uploadedByUserId,
                            mediaUploadProcessRuleId,
                        },
                        ...mediaArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async appendTags(
        mediaId: string,
        tags: string[],
        tx?: Prisma.TransactionClient
    ): Promise<MediaWithRelations | null> {
        return (
            (await withPrisma(async () => {
                const client = tx ?? prisma;

                const existing = await client?.media.findUnique({
                    where: {id: mediaId},
                    select: {tags: true},
                });
                if (!existing) return null;

                const merged = Array.from(new Set([...(existing.tags ?? []), ...tags]));

                return (
                    client?.media.update({
                        where: {id: mediaId},
                        data: {tags: {set: merged}},
                        ...mediaArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async findMediaByTag(
        userId: string,
        tag: string,
        tx?: Prisma.TransactionClient
    ): Promise<MediaWithRelations[] | null> {
        return (
            (await withPrisma(() => {
                const client = tx ?? prisma;
                return (
                    client?.media.findMany({
                        where: {
                            uploadedByUserId: userId,
                            throughDate: null,
                            tags: {has: tag},
                        },
                        ...mediaArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async findChildMediaByTag(
        parentId: string,
        tag: string,
        tx?: Prisma.TransactionClient
    ): Promise<MediaWithRelations[] | null> {
        return (
            (await withPrisma(() => {
                const client = tx ?? prisma;
                return (
                    client?.media.findMany({
                        where: {
                            parentId,
                            throughDate: null,
                            tags: {has: tag},
                        },
                        ...mediaArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    generateFullUrl(media: MediaWithRelations): string {
        const server = media.server ?? null;
        if (server) {
            const u = new URL(server.endpoint);
            u.pathname = `${media.url}/${media.filename}`;
            return u.toString();
        }
        return `${media.url}/${media.filename}`;
    }

    generateMediaFileViewModel(media: MediaWithRelations): MediaFileViewModel {
        return {
            id: media.id,
            fileExtension: media.fileExtension,
            mimeType: media.mimeType,
            url: this.generateFullUrl(media),
            filename: media.filename,
            size: media.size,
        };
    }

    async findLatestMediaViewByPurposeForUsers(
        userIds: string[],
        purpose: UserMediaPurpose,
        tx?: Prisma.TransactionClient
    ): Promise<Map<string, MediaFileViewModel> | null> {
        const out = new Map<string, MediaFileViewModel>();
        if (userIds.length === 0) return out;

        return withPrisma(async () => {
            const db: Prisma.TransactionClient = tx ?? prisma;

            const rows = await db.userMedia.findMany({
                where: {
                    userId: {in: userIds},
                    purpose,
                    throughDate: null,                 // active link
                    media: {is: {throughDate: null}}, // ensure media itself is active
                },
                include: {media: {include: mediaArgs.include}},
                orderBy: [
                    {userId: "asc"},
                    {grantedAt: "desc"}, // latest assignment first
                    {id: "desc"},
                ],
            });

            for (const row of rows) {
                const uid = row.userId;
                if (!out.has(uid) && row.media) {
                    out.set(uid, this.generateMediaFileViewModel(row.media as MediaWithRelations));
                }
            }

            return out;
        });
    }

    /** Convenience wrapper for personal photos */
    async findLatestPersonalPhotoForUsers(
        userIds: string[],
        tx?: Prisma.TransactionClient
    ): Promise<Map<string, MediaFileViewModel> | null> {
        return this.findLatestMediaViewByPurposeForUsers(
            userIds,
            UserMediaPurpose.PERSONAL_PHOTO,
            tx
        );
    }

}

export default MediaQueries;
