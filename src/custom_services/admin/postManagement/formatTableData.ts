import type {PostWithRelations} from "@/db/queries/PostQueries";
import type {PostListInTableModel, PostListModel} from "@/custom_models/admin/post/postModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";

const toIsoOrNull = (d?: Date | null): string | null => (d ? d.toISOString() : null);

/** Map a single Post to a table row. */
export async function mapPostToListRow(
    {
        post,
        iso3Locale,
    }: {
        post: PostWithRelations;
        iso3Locale: string;
    },
): Promise<PostListInTableModel> {
    const {t} = await getTranslations();

    const titleText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(post.title), iso3Locale) ?? null;

    const categoryName: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(post.category?.name), iso3Locale) ??
        post.category?.key ??
        null;

    const base: PostListModel = {
        postId: post.id,
        titleText,
        type: post.type as unknown as string,
        status: post.status as unknown as string,
        visibility: post.visibility as unknown as string,
        isFeatured: post.isFeatured,
        publishedAt: toIsoOrNull(post.publishedAt),
        categoryName,
        viewsCount: post.viewsCount ?? 0,
    };

    return {
        id: post.id,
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

/** Batch: map posts to table rows. */
export async function postsToListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: PostWithRelations[];
        iso3Locale: string;
    },
): Promise<PostListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(list.map((post) => mapPostToListRow({post, iso3Locale})));
}

/** Single: map one post to a table row. */
export async function postToListInTableRow(
    {
        post,
        iso3Locale,
    }: {
        post: PostWithRelations;
        iso3Locale: string;
    },
): Promise<PostListInTableModel> {
    return mapPostToListRow({post, iso3Locale});
}

