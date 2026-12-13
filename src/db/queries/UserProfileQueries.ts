import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import { Prisma, UserProfile } from "@/generated/prisma/client";

// Typed args for selecting only the userProfile relation
const userProfileOnlyArgs = {
    select: { userProfile: true },
} satisfies Prisma.UserDefaultArgs;

type UserWithProfileOnly = Prisma.UserGetPayload<typeof userProfileOnlyArgs>;

export default class UserProfileQueries {
    async getUserProfileByUserId(
        { userId }: { userId: string }
    ): Promise<UserProfile | null> {
        const row: UserWithProfileOnly | null = await withPrisma(() => {
            return prisma.user.findUnique({
                where: { id: userId },
                ...userProfileOnlyArgs,
            });
        });

        // row may be null (if the user does not exist)
        // userProfile may also be null (if the user has no profileId/profile)
        return row?.userProfile ?? null;
    }
}
