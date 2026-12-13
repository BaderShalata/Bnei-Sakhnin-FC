import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import {getTranslations} from "@/app/i18n/server_translation";

import type {SaveMarkdownImageModel} from "@nextjs-shared/shared";
import type {InsertMarkdownImageResult} from "@nextjs-shared/shared";
import prisma from "@/custom_utils/prisma";
import {captionUiToAttr, isAlignToken} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/addons/markdown/image/save",
    requiresAuth: true,
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    // Sanitize – keep filters minimal; validation enforces strict types
    const filters: Filters<SaveMarkdownImageModel> = {
        source: ["toGoodString"],
        httpUrl: ["toGoodString"],
        alignment: ["toGoodString"],
        captionPosition: ["toGoodString"],
        linkUrl: ["toGoodString"],
        markdownImage: ["toGoodUUID"],
        altText: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        caption: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        size: ["toGoodString"],
        width: ["toGoodNumber"],
        height: ["toGoodNumber"],
        ratio: ["toGoodString"],
        fit: ["toGoodString"],
    };
    const sanitizedData = sanitize<Partial<SaveMarkdownImageModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, body: Partial<SaveMarkdownImageModel>): Promise<ServerResponse<InsertMarkdownImageResult>> => {
        const {t} = await getTranslations();

        // Resolve final URL
        const url = await resolveImageUrl(body);
        if (!url) {
            return new ServerResponse(
                errorResponse({
                    title: t("unexpectedError"),
                    message: t("failedToPrepareResponse"),
                }),
                400
            );
        }

        const captionPosition = mapCaptionPosition(body.captionPosition);
        const align = mapAlign(body.alignment);

        const res: InsertMarkdownImageResult = {
            url,
            alt: body.altText,
            caption: body.caption,
            captionPosition,
            align,
            link: normalizeUrlOrUndefined(body.linkUrl),

            // include portable sizing tokens in the result
            size: body.size,
            width: typeof body.width === "number" ? body.width : undefined,
            height: typeof body.height === "number" ? body.height : undefined,
            ratio: body.ratio ?? undefined,
            fit: body.fit,

            // return media id so the editor can persist it in the markdown token
            mediaId: body.markdownImage ?? undefined,
        };

        return new ServerResponse(successResponse<InsertMarkdownImageResult>({data: res}), 200);
    }
);

/* ---------------------------- helpers ---------------------------- */
function mapCaptionPosition(
    cp?: SaveMarkdownImageModel["captionPosition"]
): InsertMarkdownImageResult["captionPosition"] | undefined {
    // UI -> attribute mapping
    return captionUiToAttr(cp ?? undefined);
}

function mapAlign(
    a?: SaveMarkdownImageModel["alignment"]
): InsertMarkdownImageResult["align"] | undefined {
    return isAlignToken(a) ? a : undefined;
}

function normalizeUrlOrUndefined(s?: string | null): string | undefined {
    const v = (s ?? "").trim();
    return v.length ? v : undefined;
}

async function resolveImageUrl(body: Partial<SaveMarkdownImageModel>): Promise<string | null> {
    if (body.source === "httpUrl") {
        const url = (body.httpUrl ?? "").trim();
        return url.length ? url : null;
    }

    if (body.source === "device") {
        const markdownImage = body.markdownImage;
        if (!markdownImage) return null;

        const media = await prisma.media.findUnique({
            where: {id: markdownImage},
            select: {
                url: true,
                filename: true,
                server: {select: {endpoint: true}},
            },
        });
        if (!media) return null;

        const base = media.server?.endpoint?.replace(/\/+$/, "") ?? "";
        const path = `${media.url.replace(/\/+$/, "")}/${media.filename}`;

        return base ? `${base}${path.startsWith("/") ? "" : "/"}${path}` : path;
    }

    return null;
}

// Import placed at bottom to avoid circular type-import warnings
import {fullValidationSchema} from "@/custom_validations/form/markdown/saveMarkdownImageValidation.server";
