import type {NextRequest} from "next/server";
import prisma from "@/custom_utils/prisma";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/* --------------------------- route config --------------------------- */
const apiConfig: RouteConfigModel = {
    apiUrl: "/api/media/[id]",
    requiresAuth: false,
    requiredPermission: [] as string[],
};

/* -------------------------------- GET -------------------------------- */
export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    // Extract the `[id]` segment from the pathname
    const path = request.nextUrl.pathname;
    const idFromPath = path.split("/").filter(Boolean).pop() ?? null;

    const raw = {id: idFromPath};
    const filters: Filters<typeof raw> = {
        id: ["toGoodUUID"],
    };
    const sanitized = sanitize(raw, filters);

    return requestHandlerFun(request, sanitized);
}, apiConfig);

/* -------------------------------- HEAD ------------------------------- */
export const HEAD = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const path = request.nextUrl.pathname;
    const idFromPath = path.split("/").filter(Boolean).pop() ?? null;

    const raw = {id: idFromPath};
    const filters: Filters<typeof raw> = {
        id: ["toGoodUUID"],
    };
    const sanitized = sanitize(raw, filters);

    return requestHandlerFun(request, sanitized, {headOnly: true});
}, apiConfig);

/* ---------------------------- core handler --------------------------- */
const requestHandlerFun = withErrorHandling(
    async (
        _request: NextRequest,
        sanitizedData: { id?: string | null },
        opts?: { headOnly?: boolean }
    ): Promise<ServerResponse> => {
        const id = sanitizedData.id?.trim() ?? null;
        if (!id) {
            return new ServerResponse({error: {title: "Bad Request", message: "Invalid media id"}}, 400);
        }

        const media = await prisma.media.findUnique({
            where: {id},
            select: {
                url: true,
                filename: true,
                server: {select: {endpoint: true}},
            },
        });

        if (!media) {
            return new ServerResponse({error: {title: "Not Found", message: "Media not found"}}, 404);
        }

        // Build absolute URL: <server.endpoint>/<media.url>/<media.filename>
        const base = (media.server?.endpoint ?? "").replace(/\/+$/, "");
        const path = `${(media.url ?? "").replace(/\/+$/, "")}/${media.filename ?? ""}`;
        const fullUrl = base ? `${base}${path.startsWith("/") ? "" : "/"}${path}` : path;

        if (!fullUrl) {
            return new ServerResponse({error: {title: "Server Error", message: "Invalid media path"}}, 500);
        }

        // Redirect via ServerResponse: set Location header and 302 status.
        const res = new ServerResponse(errorResponse({}), 302);
        res.setHeader("Location", fullUrl);

        // For HEAD, no body is needed (status + headers are enough)
        if (opts?.headOnly) return res;

        return res;
    }
);
