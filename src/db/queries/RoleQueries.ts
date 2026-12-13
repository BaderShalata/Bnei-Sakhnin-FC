import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {Prisma} from "@/generated/prisma/client";

export const roleArgs = {
    include: {
        permissions: {
            include: {
                permission: true,
            },
        },
        // users: true,
    },
} satisfies Prisma.RoleDefaultArgs;

export type RoleWithRelations = Prisma.RoleGetPayload<typeof roleArgs>;

class RoleQueries {

    async getList(
        {
            pagination,
        }: {
            pagination?: PaginationRequestModel;
        }): Promise<{
        data: RoleWithRelations[];
        totalCount: number;
    }> {
        return (
            (await withPrisma(async () => {
                const {skip, take} = preparePagination(pagination);

                const whereCondition: Prisma.RoleWhereInput = {
                    // Add filters here if/when needed
                    // e.g. throughDate: null (if you add soft-delete later)
                };

                const orderBy: Prisma.RoleOrderByWithRelationInput = {
                    createdAt: "desc",
                };

                // Query data
                const data =
                    (await prisma?.role.findMany({
                        skip,
                        take,
                        where: whereCondition,
                        orderBy,
                        ...roleArgs,
                    })) ?? [];

                // Query count
                const totalCount =
                    (await prisma?.role.count({
                        where: whereCondition,
                    })) ?? 0;

                return {data, totalCount};
            })) ?? {data: [], totalCount: 0}
        );
    }

    async getByKey(roleKey: string): Promise<RoleWithRelations | null> {
        return (
            (await withPrisma(() => {
                return (
                    prisma?.role.findFirst({
                        where: {roleKey},
                        ...roleArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }

    async getById(roleId: string): Promise<RoleWithRelations | null> {
        return (
            (await withPrisma(() => {
                return (
                    prisma?.role.findFirst({
                        where: {id: roleId},
                        ...roleArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }
}

export default RoleQueries;
