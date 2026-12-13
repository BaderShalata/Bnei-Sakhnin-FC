import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {Prisma} from "@/generated/prisma/client";

/* Typed args for Permission incl. useful relations */
export const permissionArgs = {
    include: {
        roles: {
            include: {
                role: true,
            },
        },
        // users: true,
        // blacklistedPermissions: true,
    },
} satisfies Prisma.PermissionDefaultArgs;

export type PermissionWithRelations = Prisma.PermissionGetPayload<typeof permissionArgs>;

class PermissionQueries {
    async getList(
        {
            pagination,
        }: {
            pagination?: PaginationRequestModel;
        }): Promise<{
        data: PermissionWithRelations[];
        totalCount: number;
    }> {
        return (
            (await withPrisma(async () => {
                const {skip, take} = preparePagination(pagination);

                const whereCondition: Prisma.PermissionWhereInput = {
                    // Add filters when needed
                };

                const orderBy: Prisma.PermissionOrderByWithRelationInput = {
                    createdAt: "desc",
                };

                const data =
                    (await prisma?.permission.findMany({
                        skip,
                        take,
                        where: whereCondition,
                        orderBy,
                        ...permissionArgs,
                    })) ?? [];

                const totalCount =
                    (await prisma?.permission.count({
                        where: whereCondition,
                    })) ?? 0;

                return {data, totalCount};
            })) ?? {data: [], totalCount: 0}
        );
    }

    async getByKey(permissionKey: string): Promise<PermissionWithRelations | null> {
        return (
            (await withPrisma(() => {
                return (
                    prisma?.permission.findFirst({
                        where: {permissionKey},
                        ...permissionArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async getById(permissionId: string): Promise<PermissionWithRelations | null> {
        return (
            (await withPrisma(() => {
                return (
                    prisma?.permission.findFirst({
                        where: {id: permissionId},
                        ...permissionArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }
}

export default PermissionQueries;
