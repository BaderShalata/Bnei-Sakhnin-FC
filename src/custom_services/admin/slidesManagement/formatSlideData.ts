import type {ResOfManageSlideFormData, ManageSlideResponseModel, ManageSlideLookupsResponseModel, SlideActionTypeModel, SaveSlideRequestModel, } from "@/custom_models/admin/slider/sliderModels";
import {PaginationModel, SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import SliderSlideQueries, {SliderSlideWithRelations} from "@/db/queries/SliderSlideQueries";
import SliderQueries, {SliderWithRelations} from "@/db/queries/SliderQueries";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";

/* -----------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------*/

const toPagination = (options: SelectOptionModel[]): PaginationModel =>
    ({
        data: options,
        page: 1,
        perPage: options.length,
        totalCount: options.length,
    } as unknown as PaginationModel);

function emptyManageSlideResponse(
    sliderId: string | null,
    seed?: Partial<SaveSlideRequestModel>
): ManageSlideResponseModel {
    return {
        slideId: seed?.slideId ?? "",
        sliderId: sliderId ?? "",

        image: undefined,
        imageUrl: null,

        title: generateEmptyMultiLangValueFromLanguages(languages),
        highlight: generateEmptyMultiLangValueFromLanguages(languages),
        actionLabel: generateEmptyMultiLangValueFromLanguages(languages),

        sortOrder: typeof seed?.sortOrder === "number" ? seed!.sortOrder : 0,
        isActive: seed?.isActive ?? true,

        visibleFrom: null,
        visibleTo: null,

        actionType: (seed?.actionType as SlideActionTypeModel) ?? "NONE",
        postId: null,
        href: null,
        openInNewTab: false,

        throughDate: null,
    };
}

function mapSlideToManageModel(slide: SliderSlideWithRelations): ManageSlideResponseModel {
    let image: MediaFileViewModel | undefined;
    if (slide.imageMedia) {
        const mediaQ = new MediaQueries();
        // `slideArgs` includes `imageMedia: true`, which returns a concrete Media record.
        // If your Media VM generator requires relations, update `slideArgs` accordingly.
        image = mediaQ.generateMediaFileViewModel(slide.imageMedia as unknown as MediaWithRelations);
    }

    return {
        slideId: slide.id,
        sliderId: slide.sliderId,

        image,
        imageUrl: slide.imageUrl ?? null,

        title: parseToMultiLangValue(slide.title),
        highlight: parseToMultiLangValue(slide.highlight),
        actionLabel: parseToMultiLangValue(slide.actionLabel),

        sortOrder: slide.sortOrder,
        isActive: slide.isActive,

        visibleFrom: slide.visibleFrom ? new Date(slide.visibleFrom).toISOString() : null,
        visibleTo: slide.visibleTo ? new Date(slide.visibleTo).toISOString() : null,

        actionType: slide.actionType as SlideActionTypeModel,
        postId: slide.postId ?? null,
        href: slide.href ?? null,
        openInNewTab: slide.openInNewTab,

        throughDate: slide.throughDate ? new Date(slide.throughDate).toISOString() : null,
    };
}

/* -----------------------------------------------------------------------------
 * Lookups
 * ---------------------------------------------------------------------------*/

async function buildSlidersList(): Promise<PaginationModel> {
    const res = await new SliderQueries().getAllSliders({withTotalCounts: false});
    const options: SelectOptionModel[] =  res ? (res.data as SliderWithRelations[]).map((s) => ({
        id: s.id,
        name: parseToMultiLangValue(s.name),
        searchTexts: [s.key],
    })) : [];
    return toPagination(options);
}

function buildActionTypesList(): PaginationModel {
    const options: SelectOptionModel[] = [
        {id: "NONE", name: {eng: "No action", ara: "بدون إجراء", heb: "ללא פעולה"}},
        {id: "POST", name: {eng: "Open post", ara: "فتح منشور", heb: "פתח פוסט"}},
        {id: "URL", name: {eng: "Open link", ara: "فتح رابط", heb: "פתח קישור"}},
    ];
    return toPagination(options);
}

async function buildPostsList(): Promise<PaginationModel> {
    // Placeholder until you wire a real Post list
    return toPagination([]);
}

/* -----------------------------------------------------------------------------
 * Main API
 * ---------------------------------------------------------------------------*/

export const formatSlideData = async (
    {
        sliderId,
        slideId,
    }: {
        sliderId: string | null;
        slideId: string | null;
    }): Promise<ResOfManageSlideFormData> => {
    const [slidersList, postsList, actionTypesList] = await Promise.all([
        buildSlidersList(),
        buildPostsList(),
        Promise.resolve(buildActionTypesList()),
    ]);

    let model: ManageSlideResponseModel;

    if (!slideId) {
        model = emptyManageSlideResponse(sliderId);
    } else {
        const slide = await new SliderSlideQueries().getSlideById(slideId);
        model = slide ? mapSlideToManageModel(slide) : emptyManageSlideResponse(sliderId, {slideId});
    }

    const lookups: ManageSlideLookupsResponseModel = {
        slidersList,
        postsList,
        actionTypesList,
    };

    return {
        lookups,
        formData: model,
    };
};

