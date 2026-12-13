import prisma from "@/custom_utils/prisma";
import {
    Prisma,
    Role,
} from "@/generated/prisma/client";
import withPrisma from "@/custom_utils/prismaUtil";

export const userRoleArgs = {
    include: {
        user: true,
        role: true,
    },
} satisfies Prisma.UserRoleDefaultArgs;

export type UserRoleWithRelations = Prisma.UserRoleGetPayload<typeof userRoleArgs>;

export default class UserRoleQueries {

    async getCurrentRole(userId: string): Promise<Role | null> {
        const exRoles: UserRoleWithRelations | null = await withPrisma(() => {
            return prisma?.userRole.findFirst({
                where: {
                    userId: userId,
                    throughDate: null
                },
                ...userRoleArgs
            }) || Promise.resolve(null);
        });

        return exRoles?.role ?? null;
    }
}
