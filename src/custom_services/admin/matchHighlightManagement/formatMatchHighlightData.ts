import prisma from "@/custom_utils/prisma";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type {ResOfManageMatchHighlightFormData, ManageMatchHighlightResponseModel, ManageMatchHighlightLookupsResponseModel, } from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import {MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import MatchHighlightQueries, {MatchHighlightWithRelations} from "@/db/queries/MatchHighlightQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {
    HIGHLIGHT_VIDEO_SOURCES,
    HIGHLIGHT_VIDEO_SOURCE_LABELS,
    VISIBILITIES,
    VISIBILITY_LABELS,
} from "@/config/dbEnumMaperConfig";
import {toIsoOrNull, toStaticSelectPagination} from "@nextjs-shared/shared";

function emptyManageModel(highlightId: string | null): ManageMatchHighlightResponseModel {
    return {
        highlightId: highlightId ?? "",
        title: generateEmptyMultiLangValueFromLanguages(languages),
        highlight: generateEmptyMultiLangValueFromLanguages(languages),
        slug: generateEmptyMultiLangValueFromLanguages(languages),
        slugKey: "",

        visibility: "PUBLIC",
        isFeatured: false,
        pinnedOrder: null,

        coverMedia: undefined,
        coverMediaId: null,

        videoSource: "YOUTUBE",
        youtubeUrl: "",
        facebookUrl: "",
        categoryId: null,
        videoMediaId: null,

        eventDate: null,
        publishedAt: null,
        durationSeconds: null,

        viewsCount: 0,
        postId: null,
    };
}

function mapToManageModel(entity: MatchHighlightWithRelations): ManageMatchHighlightResponseModel {
    const title: MultiLangValue = parseToMultiLangValue(entity.title);
    const highlight: MultiLangValue = parseToMultiLangValue(entity.highlight);
    const slug: MultiLangValue = parseToMultiLangValue(entity.slug);

    return {
        highlightId: entity.id,
        title,
        highlight,
        slug,
        slugKey: entity.slugKey ?? "",

        visibility: (entity.visibility as unknown) as string,
        isFeatured: entity.isFeatured,
        pinnedOrder: entity.pinnedOrder ?? null,

        coverMedia: undefined,
        coverMediaId: entity.coverMediaId ?? null,

        videoSource: (entity.videoSource as unknown) as string,
        youtubeUrl: entity.youtubeUrl ?? "",
        facebookUrl: entity.facebookUrl ?? "",
        categoryId: entity.categoryId,
        videoMediaId: entity.videoMediaId ?? null,

        eventDate: toIsoOrNull(entity.eventDate),
        publishedAt: toIsoOrNull(entity.publishedAt),
        durationSeconds: entity.durationSeconds ?? null,

        viewsCount: entity.viewsCount ?? 0,
        postId: entity.postId ?? null,
    };
}

export const formatMatchHighlightData = async ({
                                                   highlightId,
                                               }: {
    highlightId: string | null;
}): Promise<ResOfManageMatchHighlightFormData> => {
    // Lookups
    const videoSourcesList: ManageMatchHighlightLookupsResponseModel["videoSourcesList"] =
        toStaticSelectPagination(HIGHLIGHT_VIDEO_SOURCES, HIGHLIGHT_VIDEO_SOURCE_LABELS);

    const visibilitiesList: ManageMatchHighlightLookupsResponseModel["visibilitiesList"] =
        toStaticSelectPagination(VISIBILITIES, VISIBILITY_LABELS);

    // Model
    let model: ManageMatchHighlightResponseModel;
    if (!highlightId) {
        model = emptyManageModel(null);
    } else {
        const q = new MatchHighlightQueries();
        const entity = await q.getMatchHighlightById(highlightId);
        model = entity ? mapToManageModel(entity) : emptyManageModel(highlightId);

        // Cover media preview
        if (model.coverMediaId) {
            const mq = new MediaQueries();
            const media = await mq.findMediaById(model.coverMediaId);
            if (media) {
                model.coverMedia = mq.generateMediaFileViewModel(media) as MediaFileViewModel;
            }
        }
        // (مقطع الفيديو المرفوع: يمكن توليد VM إضافي عند الحاجة)
    }

    const lookups: ManageMatchHighlightLookupsResponseModel = {
        videoSourcesList,
        visibilitiesList,
        categories: (await prisma.videoCategory.findMany({orderBy:{createdAt:"asc"}})).map(c=>({id:c.id,name:c.name as Record<string,string>})),
    };

    return {
        lookups,
        formData: model,
    };
};

