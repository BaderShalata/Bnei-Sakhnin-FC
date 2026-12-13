import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import RoleQueries, {RoleWithRelations} from "@/db/queries/RoleQueries";
import type {MultiLangValue} from "@nextjs-shared/shared";

export const getUsersFiltersFormData = async (
    {
        pagination,
    }: {
        pagination?: PaginationRequestModel;
    }
): Promise<PaginationModel> => {
    const roles: {
        data: RoleWithRelations[];
        totalCount: number;
    } = await new RoleQueries().getList({pagination});

    const options: SelectOptionModel[] = roles.data.map((role) => {
        const name: MultiLangValue = parseToMultiLangValue(role.name);
        const searchTexts: string[] = [
            role.roleKey,
            ...Object.values(name ?? {}),
        ].filter((v): v is string => typeof v === "string" && v.trim() !== "");

        return {
            id: role.id,
            name,
            searchTexts,
        };
    });

    return {
        data: options,
        pagination: pagination ?? {page: 1},
    };
};

