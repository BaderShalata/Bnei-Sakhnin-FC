import type {ResOfManageMarkdownImageFormData, ManageMarkdownImageFormLookupsModel, LoadFormManageMarkdownImageModel, OpenMarkdownImageModel, } from "@nextjs-shared/shared";
import type {PaginationModel, SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import {
    defaultCaptionPosition, defaultSource, SOURCE_IDS, CAPTION_POSITION_IDS, } from "@/config/form/markdownMediaConfig";
import MediaQueries from "@/db/queries/MediaQueries";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {toLowerCamelCase} from "@nextjs-shared/shared";

/** Create a PaginationModel from existing SelectOptionModel[] config. */
function toPaginationModel(options: SelectOptionModel[]): PaginationModel {
    const pagination: PaginationRequestModel = {
        page: 1,
        pageSize: options.length,
        filters: [],
        sorts: [],
    };
    return {pagination, data: options};
}

export const formatMarkdownImageData = async (
    {
        open,
    }: {
        open: Partial<OpenMarkdownImageModel> | null | undefined;
    }): Promise<ResOfManageMarkdownImageFormData> => {
    const {getNestedTranslation} = await getTranslations();

    const sourceOptions: SelectOptionModel[] = SOURCE_IDS.map((id) => ({
        id,
        name: getNestedTranslation(toLowerCamelCase(`sources_${id}`)),
    }));

    const captionPositionOptions: SelectOptionModel[] = CAPTION_POSITION_IDS.map((id) => ({
        id,
        name: getNestedTranslation(toLowerCamelCase(`captionPositions_${id}`)),
    }));

    const sources: PaginationModel = toPaginationModel(sourceOptions);
    const captionPositions: PaginationModel = toPaginationModel(captionPositionOptions);

    const selectedSource: SelectOptionModel | null =
        sourceOptions.find((o) => o.id === (open?.source ?? defaultSource)) ??
        sourceOptions[0] ??
        null;

    const selectedCaptionPosition: SelectOptionModel | null =
        captionPositionOptions.find((o) => o.id === (open?.captionPosition ?? defaultCaptionPosition)) ??
        captionPositionOptions[0] ??
        null;

    // Optional: load media file VM for edit mode
    let markdownImageFile: MediaFileViewModel | undefined;

    if (open?.markdownImageId) {
        const mq = new MediaQueries();
        const media = await mq.findMediaById(open.markdownImageId);
        if (media) {
            markdownImageFile = mq.generateMediaFileViewModel(media);
        }
    }

    const lookups: ManageMarkdownImageFormLookupsModel = {sources, captionPositions};

    const formData: LoadFormManageMarkdownImageModel = {
        markdownImageId: open?.markdownImageId ?? undefined,

        source: open?.source ?? defaultSource,
        markdownImage: open?.markdownImage ?? "",
        httpUrl: open?.httpUrl ?? "",
        altText: open?.altText ?? {},
        alignment: open?.alignment ?? null,
        caption: open?.caption ?? {},
        captionPosition: open?.captionPosition ?? defaultCaptionPosition,
        linkUrl: open?.linkUrl ?? "",

        size: open?.size ?? "md",
        width: typeof open?.width === "number" ? open?.width : null,
        height: typeof open?.height === "number" ? open?.height : null,
        ratio: open?.ratio ?? null,
        fit: open?.fit ?? "contain",

        markdownImageFile,

        selectedSource,
        selectedCaptionPosition,
    };

    return {lookups, formData};
};
