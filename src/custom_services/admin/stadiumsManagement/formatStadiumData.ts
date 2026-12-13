import type {ResOfManageStadiumFormData, ManageStadiumResponseModel, ManageStadiumLookupsResponseModel, SaveStadiumRequestModel, } from "@/custom_models/admin/stadium/stadiumModels";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import StadiumQueries, {StadiumWithRelations} from "@/db/queries/StadiumQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";

/* Helpers */
function emptyManageStadiumResponse(seed?: Partial<SaveStadiumRequestModel>): ManageStadiumResponseModel {
    return {
        stadiumId: seed?.stadiumId ?? "",
        name: generateEmptyMultiLangValueFromLanguages(languages),
        externalNumericId: null,
        mongoObjectId: null,
        createdAt: null,
        updatedAt: null,
    };
}

function mapStadiumToManageModel(stadium: StadiumWithRelations): ManageStadiumResponseModel {
    return {
        stadiumId: stadium.id,
        name: parseToMultiLangValue(stadium.name),
        externalNumericId: stadium.externalNumericId ?? null,
        mongoObjectId: stadium.mongoObjectId ?? null,
        createdAt: stadium.createdAt ? new Date(stadium.createdAt).toISOString() : null,
        updatedAt: stadium.updatedAt ? new Date(stadium.updatedAt).toISOString() : null,
    };
}

/* API */
export const formatStadiumData = async ({
                                            stadiumId,
                                        }: {
    stadiumId: string | null;
}): Promise<ResOfManageStadiumFormData> => {
    const lookups: ManageStadiumLookupsResponseModel = {};

    let model: ManageStadiumResponseModel;

    if (!stadiumId) {
        // Manual creation not allowed; still return an empty model to render the form safely if needed.
        model = emptyManageStadiumResponse();
    } else {
        const stadium = await new StadiumQueries().getStadiumById(stadiumId);
        model = stadium ? mapStadiumToManageModel(stadium) : emptyManageStadiumResponse({stadiumId});
    }

    return {
        lookups,
        formData: model,
    };
};

