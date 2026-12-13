import type {Prisma} from "@/generated/prisma/client";
import type {SliderSlideWithRelations} from "@/db/queries/SliderSlideQueries";
import type {
    SlideListInTableModel, SlideListModel, SlideActionTypeModel, } from "@/custom_models/admin/slider/sliderModels";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";

/** Map a single slide to a table row. */
export async function mapSlideToSlideListRow(
    {
        slide,
        iso3Locale,
    }: {
        slide: SliderSlideWithRelations;
        iso3Locale: string;
    }): Promise<SlideListInTableModel> {
    const {t} = await getTranslations();

    // Localized strings
    const titleText: string = getStringFromMultiLangValueByLang(parseToMultiLangValue(slide.title), iso3Locale) ?? null;
    const highlightText: string = getStringFromMultiLangValueByLang(parseToMultiLangValue(slide.highlight), iso3Locale) ?? null;

    // Media preview (if available)
    const mediaQ = new MediaQueries();
    const image =
        slide.imageMedia
            ? mediaQ.generateMediaFileViewModel(slide.imageMedia as unknown as MediaWithRelations)
            : undefined;

    const base: SlideListModel = {
        slideId: slide.id,
        sliderId: slide.sliderId,
        sliderKey: slide.slider?.key ?? "",

        image,
        imageUrl: slide.imageUrl ?? null,

        titleText,
        highlightText,

        sortOrder: slide.sortOrder,
        isActive: slide.isActive,

        visibleFrom: slide.visibleFrom ? new Date(slide.visibleFrom).toISOString() : null,
        visibleTo: slide.visibleTo ? new Date(slide.visibleTo).toISOString() : null,
        throughDate: slide.throughDate ? new Date(slide.throughDate).toISOString() : null,

        actionType: slide.actionType as SlideActionTypeModel,
        postTitle: null, // not selected in slideArgs; wire if you add post.title
        href: slide.href ?? null,
        openInNewTab: slide.openInNewTab,
    };

    return {
        id: slide.id,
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

/** Batch: map slides to table rows. */
export async function slidesToSlideListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: SliderSlideWithRelations[];
        iso3Locale: string;
        tx?: Prisma.TransactionClient;
    }): Promise<SlideListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(
        list.map((slide) =>
            mapSlideToSlideListRow({
                slide,
                iso3Locale,
            })
        )
    );
}

/** Single: map one slide to a table row. */
export async function slideToSlideListInTableRow(
    {
        slide,
        iso3Locale,
    }: {
        slide: SliderSlideWithRelations;
        iso3Locale: string;
        tx?: Prisma.TransactionClient;
    }): Promise<SlideListInTableModel> {
    return mapSlideToSlideListRow({slide, iso3Locale});
}

