import type {ResOfManageSliderFormData, ManageSliderResponseModel, ManageSliderLookupsResponseModel, } from "@/custom_models/admin/slider/sliderModels";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import SliderQueries, {SliderWithRelations} from "@/db/queries/SliderQueries";

/* ----------------------- helpers to shape the payload ---------------------- */

function emptyManageSliderResponse(sliderId: string | null): ManageSliderResponseModel {
    return {
        sliderId: sliderId ?? "",
        key: "",
        name: generateEmptyMultiLangValueFromLanguages(languages),
        isActive: true,
    };
}

function mapSliderToManageModel(slider: SliderWithRelations): ManageSliderResponseModel {
    const name: MultiLangValue = parseToMultiLangValue(slider.name);
    return {
        sliderId: slider.id,
        key: slider.key,
        name,
        isActive: slider.isActive,
    };
}

/* ---------------------------------- main ---------------------------------- */
export const formatSliderData = async (
    {
        sliderId,
    }: {
        sliderId: string | null;
    }): Promise<ResOfManageSliderFormData> => {
    const lookups: ManageSliderLookupsResponseModel = {} as ManageSliderLookupsResponseModel;

    let model: ManageSliderResponseModel;
    if (!sliderId) {
        model = emptyManageSliderResponse(null);
    } else {
        const slider: SliderWithRelations | null = await new SliderQueries().getSliderById(sliderId);
        model = slider ? mapSliderToManageModel(slider) : emptyManageSliderResponse(sliderId);
    }

    return {
        lookups,
        formData: model,
    };
};

