import type {PostCategoryWithRelations} from "@/db/queries/PostCategoryQueries";
import type {
    PostCategoryListInTableModel, PostCategoryListModel, } from "@/custom_models/admin/postCategory/postCategoryModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";

/** Map a single PostCategory to a table row. */
export async function mapPostCategoryToListRow(
    {
        category,
        iso3Locale,
    }: {
        category: PostCategoryWithRelations;
        iso3Locale: string;
    },
): Promise<PostCategoryListInTableModel> {
    const {t} = await getTranslations();

    const nameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(category.name), iso3Locale) ?? null;

    const descriptionText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(category.description), iso3Locale) ?? null;

    const postsCount: number = category._count?.posts ?? 0;

    const base: PostCategoryListModel = {
        categoryId: category.id,
        key: category.key,
        nameText,
        descriptionText,
        postsCount,
    };

    return {
        id: category.id,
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

/** Batch: map categories to table rows. */
export async function postCategoriesToListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: PostCategoryWithRelations[];
        iso3Locale: string;
    },
): Promise<PostCategoryListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(
        list.map((category) =>
            mapPostCategoryToListRow({
                category,
                iso3Locale,
            }),
        ),
    );
}

/** Single: map one category to a table row. */
export async function postCategoryToListInTableRow(
    {
        category,
        iso3Locale,
    }: {
        category: PostCategoryWithRelations;
        iso3Locale: string;
    },
): Promise<PostCategoryListInTableModel> {
    return mapPostCategoryToListRow({category, iso3Locale});
}

