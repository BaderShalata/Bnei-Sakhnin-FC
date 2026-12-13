import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
export default class LeagueQueries {
    async getAllLeagues({pagination}: { pagination: PaginationRequestModel }) {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);
            const [data, totalCount] = await prisma.$transaction([
                prisma.league.findMany({skip, take, orderBy: {createdAt: "desc"}}),
                prisma.league.count(),
            ]);
            return {data, totalCount};
        });
    }
}
