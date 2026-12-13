import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {Prisma} from "@/generated/prisma/client";

/* Typed args for Server with a lightweight count include */
export const serverArgs = {
    include: {
        _count: {
            select: { media: true },
        },
    },
} satisfies Prisma.ServerDefaultArgs;

export type ServerWithRelations = Prisma.ServerGetPayload<typeof serverArgs>;

class ServerQueries {
    async getFirstServer(
        tx?: Prisma.TransactionClient
    ): Promise<ServerWithRelations | null> {
        return (
            (await withPrisma(() => {
                const client = tx ?? prisma;
                return (
                    client?.server.findFirst({
                        orderBy: {createdAt: "asc"},
                        ...serverArgs,
                    }) || Promise.resolve(null)
                );
            })) ?? null
        );
    }
}

export default ServerQueries;
