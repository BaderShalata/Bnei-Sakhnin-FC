import type {SliderWithRelations} from "@/db/queries/SliderQueries";
import type {
    SliderListInTableModel, SliderListModel, } from "@/custom_models/admin/slider/sliderModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";

/** Map a single slider to a table row. */
export async function mapSliderToSliderListRow(
    {
        slider,
        iso3Locale,
    }: {
        slider: SliderWithRelations;
        iso3Locale: string;
    }): Promise<SliderListInTableModel> {
    const {t} = await getTranslations();

    const nameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(slider.name), iso3Locale) ??
        null;

    const slidesCount: number = slider._count?.slides ?? 0;

    const base: SliderListModel = {
        sliderId: slider.id,
        key: slider.key,
        nameText,
        isActive: slider.isActive,
        slidesCount,
    };

    return {
        id: slider.id,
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

/** Batch: map sliders to table rows. */
export async function slidersToSliderListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: SliderWithRelations[];
        iso3Locale: string;
    }): Promise<SliderListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(
        list.map((slider) =>
            mapSliderToSliderListRow({
                slider,
                iso3Locale,
            })
        )
    );
}

/** Single: map one slider to a table row. */
export async function sliderToSliderListInTableRow(
    {
        slider,
        iso3Locale,
    }: {
        slider: SliderWithRelations;
        iso3Locale: string;
    }): Promise<SliderListInTableModel> {
    return mapSliderToSliderListRow({slider, iso3Locale});
}

