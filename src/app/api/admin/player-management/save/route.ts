import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";

import {
    SavePlayerRequestModel,
    PlayerListInTableModel,
} from "@/custom_models/admin/player/playerModels";
import PlayerQueries, {PlayerWithRelations} from "@/db/queries/PlayerQueries";
import {fullValidationSchema} from "@/custom_validations/admin/playerManagement/savePlayerValidation.server";
import {playerToListInTableRow} from "@/custom_services/admin/playerManagement/formatTableData";
import {signalAppBackend} from "@/custom_services/appSignal";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/player-management/save",
    requiresAuth: true,
    requiredPermission: [Permissions.CREATE_PLAYER.key, Permissions.UPDATE_PLAYER.key],
};

const strOrNull = (v?: string | null): string | null =>
    typeof v === "string" && v.trim() !== "" ? v : null;

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data: unknown = await request.json();
    if (typeof data !== "object" || !data) data = {};

    const filters: Filters<SavePlayerRequestModel> = {
        playerId: ["toGoodUUID"],

        name: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        slug: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        slugKey: ["toGoodString"],
        biography: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        profileImageMediaId: ["toGoodUUID"],
        profileImageUrl: ["toGoodString"],

        role: ["toGoodString"],
        positionPrimary: ["toGoodString"],
        positionSecondary: ["toGoodString"],
        shirtNumber: [],
        preferredFoot: ["toGoodString"],

        dateOfBirth: ["toGoodString"],
        heightCm: [],
        weightKg: [],

        nationalityCountryId: ["toGoodUUID"],

        joinedAt: ["toGoodString"],
        leftAt: ["toGoodString"],

        status: ["toGoodString"],
        visibility: ["toGoodString"],
        isFeatured: ["toGoodBoolean"],
        pinnedOrder: [],
        publishedAt: ["toGoodString"],
    };

    const sanitizedData: Partial<SavePlayerRequestModel> =
        sanitize<Partial<SavePlayerRequestModel>>(data as Partial<SavePlayerRequestModel>, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<SavePlayerRequestModel>): Promise<ServerResponse<PlayerListInTableModel>> => {
        const {iso3Locale, t} = await getTranslations();

        const saved: PlayerWithRelations | null = await new PlayerQueries().savePlayer({
            playerId: sanitizedData.playerId,

            name: sanitizedData.name ?? {},
            slug: sanitizedData.slug ?? {},
            slugKey: sanitizedData.slugKey ?? null,

            biography: sanitizedData.biography ?? {},

            profileImageMediaId: strOrNull(sanitizedData.profileImageMediaId),
            profileImageUrl: strOrNull(sanitizedData.profileImageUrl),

            role: strOrNull(sanitizedData.role),
            positionPrimary: strOrNull(sanitizedData.positionPrimary),
            positionSecondary: strOrNull(sanitizedData.positionSecondary),
            preferredFoot: strOrNull(sanitizedData.preferredFoot),
            shirtNumber: sanitizedData.shirtNumber ?? null,

            dateOfBirth: sanitizedData.dateOfBirth ?? null,
            heightCm: sanitizedData.heightCm ?? null,
            weightKg: sanitizedData.weightKg ?? null,

            nationalityCountryId: strOrNull(sanitizedData.nationalityCountryId),

            joinedAt: sanitizedData.joinedAt ?? null,
            leftAt: sanitizedData.leftAt ?? null,

            status: sanitizedData.status ?? "PUBLISHED",
            visibility: sanitizedData.visibility ?? "PUBLIC",
            isFeatured: Boolean(sanitizedData.isFeatured),
            pinnedOrder: sanitizedData.pinnedOrder ?? null,
            publishedAt: sanitizedData.publishedAt ?? null,
        });
        // The mobile app's squad shows the players this page edits.
        if (saved) await signalAppBackend("players");

        const row: PlayerListInTableModel | null = saved ? await playerToListInTableRow({
            entity: saved,
            iso3Locale,
        }) : null;

        if (!row) {
            return new ServerResponse(
                errorResponse({
                    title: t("unexpectedError"),
                    message: t("failedToPrepareResponse"),
                }),
                500,
            );
        }

        return new ServerResponse(successResponse<PlayerListInTableModel>({data: row}), 200);
    },
);
