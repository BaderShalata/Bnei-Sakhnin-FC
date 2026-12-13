import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import PermissionQueries, {
    PermissionWithRelations, } from "@/db/queries/PermissionQueries";
import type {MultiLangValue} from "@nextjs-shared/shared";

export const getPermissionsFiltersFormData = async (
    {
        pagination,
    }: {
        pagination?: PaginationRequestModel;
    }): Promise<PaginationModel> => {
    const permissions: {
        data: PermissionWithRelations[];
        totalCount: number;
    } = await new PermissionQueries().getList({pagination});

    const options: SelectOptionModel[] = permissions.data.map((perm) => {
        const name: MultiLangValue = parseToMultiLangValue(perm.name);
        const searchTexts: string[] = [perm.permissionKey, ...Object.values(name ?? {})].filter(
            (v): v is string => typeof v === "string" && v.trim() !== "",
        );

        return {
            id: perm.id,
            name,
            searchTexts,
        };
    });

    return {
        data: options,
        pagination: pagination ?? {page: 1},
    };
};

