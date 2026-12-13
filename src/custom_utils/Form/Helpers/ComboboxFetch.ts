import type {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import {fetchComboboxPage} from "@nextjs-shared/shared";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";

export async function fetchPage(
    pagination: PaginationModel,
    page: number,
    search: string,
): Promise<SelectOptionModel[]> {
    return fetchComboboxPage(fetchUtil, {pagination, page, search});
}
