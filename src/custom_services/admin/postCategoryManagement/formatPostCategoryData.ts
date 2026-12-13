import type {ResOfManagePostCategoryFormData, ManagePostCategoryResponseModel, ManagePostCategoryLookupsResponseModel, } from "@/custom_models/admin/postCategory/postCategoryModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import PostCategoryQueries, {PostCategoryWithRelations} from "@/db/queries/PostCategoryQueries";

/* ----------------------- helpers to shape the payload ---------------------- */

function emptyManageCategoryResponse(categoryId: string | null): ManagePostCategoryResponseModel {
    return {
        categoryId: categoryId ?? "",
        key: "",
        name: generateEmptyMultiLangValueFromLanguages(languages),
        description: generateEmptyMultiLangValueFromLanguages(languages),
    };
}

function mapCategoryToManageModel(category: PostCategoryWithRelations): ManagePostCategoryResponseModel {
    const name: MultiLangValue = parseToMultiLangValue(category.name);
    const description: MultiLangValue = parseToMultiLangValue(category.description);
    return {
        categoryId: category.id,
        key: category.key,
        name,
        description,
    };
}

/* ---------------------------------- main ---------------------------------- */
export const formatPostCategoryData = async (
    {
        categoryId,
    }: {
        categoryId: string | null;
    },
): Promise<ResOfManagePostCategoryFormData> => {
    const lookups: ManagePostCategoryLookupsResponseModel = {} as ManagePostCategoryLookupsResponseModel;

    let model: ManagePostCategoryResponseModel;
    if (!categoryId) {
        model = emptyManageCategoryResponse(null);
    } else {
        const category: PostCategoryWithRelations | null = await new PostCategoryQueries().getPostCategoryById(categoryId);
        model = category ? mapCategoryToManageModel(category) : emptyManageCategoryResponse(categoryId);
    }

    return {
        lookups,
        formData: model,
    };
};

