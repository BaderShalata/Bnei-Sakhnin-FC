import type {ResOfManagePlayerFormData, ManagePlayerResponseModel, ManagePlayerLookupsResponseModel, } from "@/custom_models/admin/player/playerModels";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import PlayerQueries, {PlayerWithRelations} from "@/db/queries/PlayerQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {
    PLAYER_ROLES,
    PLAYER_ROLE_LABELS,
    PLAYER_POSITIONS,
    PLAYER_POSITION_LABELS,
    PREFERRED_FEET,
    PREFERRED_FEET_LABELS,
    CONTENT_STATUSES,
    CONTENT_STATUS_LABELS,
    VISIBILITIES,
    VISIBILITY_LABELS,
} from "@/config/dbEnumMaperConfig";
import {toIsoOrNull, toStaticSelectPagination} from "@nextjs-shared/shared";
import {Prisma} from "@/generated/prisma/client";
import CountryQueries, {CountryWithRelations, GetAllCountriesResult} from "@/db/queries/CountryQueries";

function emptyManagePlayerResponse(playerId: string | null): ManagePlayerResponseModel {
    return {
        playerId: playerId ?? "",

        name: generateEmptyMultiLangValueFromLanguages(languages),
        slug: generateEmptyMultiLangValueFromLanguages(languages),
        slugKey: "",

        biography: generateEmptyMultiLangValueFromLanguages(languages),

        profileImage: undefined,
        profileImageMediaId: null,
        profileImageUrl: "",

        role: null,
        positionPrimary: null,
        positionSecondary: null,
        shirtNumber: null,
        preferredFoot: null,

        dateOfBirth: null,
        heightCm: null,
        weightKg: null,

        nationalityCountryId: null,

        joinedAt: null,
        leftAt: null,

        status: "PUBLISHED",
        visibility: "PUBLIC",
        isFeatured: false,
        pinnedOrder: null,
        publishedAt: null,
    };
}

function mapPlayerToManageModel(entity: PlayerWithRelations): ManagePlayerResponseModel {
    const name: MultiLangValue = parseToMultiLangValue(entity.name);
    const slug: MultiLangValue = parseToMultiLangValue(entity.slug);
    const biography: MultiLangValue = parseToMultiLangValue(entity.biography);

    return {
        playerId: entity.id,

        name,
        slug,
        slugKey: entity.slugKey ?? "",

        biography,

        profileImage: undefined,
        profileImageMediaId: entity.profileImageMediaId ?? null,
        profileImageUrl: entity.profileImageUrl ?? "",

        role: (entity.role ?? null) as string | null,
        positionPrimary: (entity.positionPrimary ?? null) as string | null,
        positionSecondary: (entity.positionSecondary ?? null) as string | null,
        shirtNumber: entity.shirtNumber ?? null,
        preferredFoot: (entity.preferredFoot ?? null) as string | null,

        dateOfBirth: toIsoOrNull(entity.dateOfBirth),
        heightCm: entity.heightCm ?? null,
        weightKg: entity.weightKg ?? null,

        nationalityCountryId: entity.nationalityCountryId ?? null,

        joinedAt: toIsoOrNull(entity.joinedAt),
        leftAt: toIsoOrNull(entity.leftAt),

        status: entity.status as unknown as string,
        visibility: entity.visibility as unknown as string,
        isFeatured: entity.isFeatured,
        pinnedOrder: entity.pinnedOrder ?? null,
        publishedAt: toIsoOrNull(entity.publishedAt),
    };
}

export const formatPlayerData = async (
    {
        playerId,
    }: {
        playerId: string | null;
    },
): Promise<ResOfManagePlayerFormData> => {
    // Lookups
    const rolesList: ManagePlayerLookupsResponseModel["rolesList"] =
        toStaticSelectPagination(PLAYER_ROLES, PLAYER_ROLE_LABELS);

    const positionsList: ManagePlayerLookupsResponseModel["positionsList"] =
        toStaticSelectPagination(PLAYER_POSITIONS, PLAYER_POSITION_LABELS);

    const preferredFeetList: ManagePlayerLookupsResponseModel["preferredFeetList"] =
        toStaticSelectPagination(PREFERRED_FEET, PREFERRED_FEET_LABELS);

    const statusesList: ManagePlayerLookupsResponseModel["statusesList"] =
        toStaticSelectPagination(CONTENT_STATUSES, CONTENT_STATUS_LABELS);

    const visibilitiesList: ManagePlayerLookupsResponseModel["visibilitiesList"] =
        toStaticSelectPagination(VISIBILITIES, VISIBILITY_LABELS);

    // Countries lookup
    const countryQ = new CountryQueries();
    const result: GetAllCountriesResult<CountryWithRelations> | null = await countryQ.getAllCountries({
        pagination: {
            page: 1,
            pageSize: 1000,
            sorts: [{field: "createdAt", operation: "desc"}],
        },
    });

    const countriesData: SelectOptionModel[] = result ? result?.data.map((c: {
        id: string;
        key?: string | null;
        name?: Prisma.JsonValue

    }) => ({
        id: c.id,
        name: parseToMultiLangValue(c.name),
        searchTexts: c.key ? [c.key] : [],
    })): [];

    const countriesList: ManagePlayerLookupsResponseModel["countriesList"] = {
        data: countriesData,
        pagination: {
            getMorePath: null,
            page: 1,
            pageSize: countriesData.length || 1,
            totalCount: countriesData.length,
            sorts: [],
            sortableFields: [],
            filters: [],
        },
    };

    // Model
    let model: ManagePlayerResponseModel;
    if (!playerId) {
        model = emptyManagePlayerResponse(null);
    } else {
        const q = new PlayerQueries();
        const entity = await q.getPlayerById(playerId);
        model = entity ? mapPlayerToManageModel(entity) : emptyManagePlayerResponse(playerId);

        if (model.profileImageMediaId) {
            const mq = new MediaQueries();
            const media = await mq.findMediaById(model.profileImageMediaId);
            if (media) {
                model.profileImage = mq.generateMediaFileViewModel(media) as MediaFileViewModel;
            }
        }
    }

    const lookups: ManagePlayerLookupsResponseModel = {
        rolesList,
        positionsList,
        preferredFeetList,
        statusesList,
        visibilitiesList,
        countriesList,
    };

    return {
        lookups,
        formData: model,
    };
};

