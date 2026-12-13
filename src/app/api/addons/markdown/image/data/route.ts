import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters, OpenMarkdownImageModel, ResOfManageMarkdownImageFormData} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse} from "@nextjs-shared/shared";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";


import {fullValidationSchema as noValidation} from "@/custom_validations/noValidation.server";
import {formatMarkdownImageData} from "@/custom_services/addons/markdown/image/formatMarkdownImageData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/addons/markdown/image/data",
    requiresAuth: true,
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let body = await request.json();
    if (typeof body !== "object" || !body) body = {};

    // Sanitize input including optional initial values for edit scenario
    const filters: Filters<OpenMarkdownImageModel> = {
        markdownImageId: ["toGoodUUID"],
        source: ["toGoodString"],
        markdownImage: ["toGoodUUID"],
        httpUrl: ["toGoodString"],
        alignment: ["toGoodString"],
        captionPosition: ["toGoodString"],
        linkUrl: ["toGoodString"],
        altText: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        caption: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        size: ["toGoodString"],
        width: ["toGoodNumber"],
        height: ["toGoodNumber"],
        ratio: ["toGoodString"],
        fit: ["toGoodString"],
    };
    const sanitizedData: Partial<OpenMarkdownImageModel> = sanitize<Partial<OpenMarkdownImageModel>>(body, filters);
    //S2345: Argument of type
    // (_request: NextRequest, sanitized: Partial<OpenMarkdownImageModel>) => Promise<unknown>
    // is not assignable to parameter of type
    // (request: NextRequest, data: {}) => Promise<ServerResponse<unknown>>
    // Type Promise<unknown> is not assignable to type Promise<ServerResponse<unknown>>
    // Type unknown is not assignable to type ServerResponse<unknown>
    return handlePostRequest(request, sanitizedData, noValidation, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitized: Partial<OpenMarkdownImageModel>): Promise<ServerResponse<ResOfManageMarkdownImageFormData>> => {
        const data: ResOfManageMarkdownImageFormData = await formatMarkdownImageData({
            open: sanitized,
        });

        return new ServerResponse(successResponse<ResOfManageMarkdownImageFormData>({data}), 200);
    }
);
