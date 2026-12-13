import type {ResOfManageUserFormData, ManageUserResponseModel, ManageUserLookupsResponseModel, } from "@/custom_models/admin/usersManagement/userManagmentModels";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import UserQueries, {UserWithRelations} from "@/db/queries/UserQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {getUsersFiltersFormData} from "@/custom_services/admin/rolesManagement/rolesList";
import {getPermissionsFiltersFormData} from "@/custom_services/admin/permissionsManagement/permissionsList";

function emptyManageUserResponse(userId: string | null): ManageUserResponseModel {
    return {
        userId: userId ?? "",
        selectedRoles: [],
        selectedPermissions: [],
        personalPhoto: undefined,
        firstName: generateEmptyMultiLangValueFromLanguages(languages),
        lastName: generateEmptyMultiLangValueFromLanguages(languages),
        email: "",
        mobileNumber: "",
        whatsAppNumber: "",
        newPassword: null,
    };
}

function mapUserToManageModel(
    user: UserWithRelations,
    latestPhoto?: MediaFileViewModel | null,
): ManageUserResponseModel {

    const firstName: MultiLangValue = parseToMultiLangValue(user.userProfile?.firstName);
    const lastName: MultiLangValue = parseToMultiLangValue(user.userProfile?.lastName);

    const selectedRoles: SelectOptionModel[] =
        (user.userRole ?? [])
            .filter((ur) => ur.throughDate === null)
            .map((ur) => ({
                id: ur.role.id,
                // If your role has a different display field, adjust here:
                name: parseToMultiLangValue(ur.role.name),
            }));

    const selectedPermissions: SelectOptionModel[] =
        (user.userPermissions ?? [])
            .filter((up) => up.throughDate === null)
            .map((up) => ({
                id: up.permission.id,
                // If your permission has a different display field, adjust here:
                name: parseToMultiLangValue(up.permission.name),
            }));

    const email: string = user.userEmails?.[0]?.email ?? "";
    const mobileNumber: string = user.userMobiles?.[0]?.mobileNumber ?? "";
    const whatsAppNumber: string = user.userWhatsApps?.[0]?.mobileNumber ?? "";

    return {
        userId: user.id,
        selectedRoles,
        selectedPermissions,
        personalPhoto: latestPhoto ?? undefined,
        firstName,
        lastName,
        email,
        mobileNumber,
        whatsAppNumber,
        newPassword: null,
    };
}

/* ------------------------------- main API ------------------------------ */

export const formatUserData = async (
    {
        userId,
    }: {
        userId: string | null;
    }): Promise<ResOfManageUserFormData> => {

    // fetch lookups in parallel
    const [rolesList, permissionsList] = await Promise.all([
        getUsersFiltersFormData({}),        // PaginationModel
        getPermissionsFiltersFormData({}),  // PaginationModel
    ]);

    let model: ManageUserResponseModel;

    if (!userId) {
        model = emptyManageUserResponse(null);
    } else {
        const user = await new UserQueries().getUserById(userId);
        if (!user) {
            // Not found -> return an empty model but keep provided userId
            model = emptyManageUserResponse(userId);
        } else {
            const photoMap: Map<string, MediaFileViewModel> | null = await new MediaQueries().findLatestPersonalPhotoForUsers([user.id]);
            const latestPhoto: MediaFileViewModel | null = photoMap?.get(user.id) ?? null;
            model = mapUserToManageModel(user, latestPhoto);
        }
    }

    // Assemble final payload
    const lookups: ManageUserLookupsResponseModel = {
        rolesList: rolesList,
        permissionsList: permissionsList,
    };

    // If your FormDataResponseModel expects { lookups, data }, this matches.
    // If it expects a different key (e.g., { lookups, formData }), rename "data" below.
    return {
        lookups,
        formData: model,
    };
};

