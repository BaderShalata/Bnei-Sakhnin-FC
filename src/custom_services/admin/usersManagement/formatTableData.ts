import type {Prisma} from "@/generated/prisma/client";
import type {UserWithRelations} from "@/db/queries/UserQueries";
import type {UserListInTableModel, UserListModel} from "@/custom_models/admin/usersManagement/userManagmentModels";
import type {MediaFileViewModel} from "@nextjs-shared/shared";
import MediaQueries from "@/db/queries/MediaQueries";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";
import {getUserPersonalName} from "@/custom_utils/dbUtils";

/** Map a single user to a table row. */
export async function mapUserToUserListRow(
    {
        user,
        iso3Locale,
        personalPhoto = null,
    }: {
        user: UserWithRelations;
        iso3Locale: string;
        personalPhoto?: MediaFileViewModel | null;
    }
): Promise<UserListInTableModel> {
    const {t} = await getTranslations();
    const p = user.userProfile ?? null;

    const personalName: string | null = getUserPersonalName({
        iso3Locale,
        userProfile: p,
        parts: 4,
    });

    const email: string = user.userEmails?.[0]?.email ?? "";
    const mobileNumber: string =
        user.userMobiles?.[0]?.mobileNumber ??
        user.userWhatsApps?.[0]?.mobileNumber ??
        "";

    const base: UserListModel = {
        userId: user.id,
        personalPhoto,
        personalName,
        email,
        mobileNumber,
    };

    return {
        id: user.id,
        ...base,
        actions: [
            {
                type: "serverButton",
                key: "modify",
                label: t("modify"),
                variant: ButtonVariant.Warning,
            },
        ],
    };
}

/** Batch: map users to table rows, enriching with latest personal photo (single round-trip). */
export async function usersToUserListInTable(
    {
        list,
        iso3Locale,
        tx,
    }: {
        list: UserWithRelations[];
        iso3Locale: string;
        tx?: Prisma.TransactionClient;
    }
): Promise<UserListInTableModel[]> {
    if (list.length === 0) return [];

    const userIds: string[] = list.map((u) => u.id);

    const mediaQ = new MediaQueries();
    const latestPhotoByUser: Map<string, MediaFileViewModel> | null =
        await mediaQ.findLatestPersonalPhotoForUsers(userIds, tx);

    return Promise.all(
        list.map((user) =>
            mapUserToUserListRow({
                user,
                iso3Locale,
                personalPhoto: latestPhotoByUser?.get(user.id) ?? null,
            })
        )
    );
}

/** Single: map one user to a table row, fetching their latest personal photo. */
export async function userToUserListInTableRow(
    {
        user,
        iso3Locale,
        tx,
    }: {
        user: UserWithRelations;
        iso3Locale: string;
        tx?: Prisma.TransactionClient;
    }
): Promise<UserListInTableModel> {
    const mediaQ = new MediaQueries();

    // Reuse the batched API for consistency; it's fine with a single id.
    const photoMap = await mediaQ.findLatestPersonalPhotoForUsers([user.id], tx);
    const personalPhoto = photoMap?.get(user.id) ?? null;

    return mapUserToUserListRow({user, iso3Locale, personalPhoto});
}
