import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse, successResponse, errorResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {getTranslations} from "@/app/i18n/server_translation";
import {adminMatchWords} from "@/custom_utils/adminMatches";
import {listAdminMatches, saveAdminMatch, MatchEditError} from "@/custom_services/admin/matchManagement";
import {signalAppBackend} from "@/custom_services/appSignal";
import {revalidatePath} from "next/cache";

export const dynamic = "force-dynamic";
const apiUrl = "/api/admin/matches/manage";
export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const {iso3Locale} = await getTranslations();
    return new ServerResponse(successResponse({data: await listAdminMatches(request.nextUrl.searchParams, iso3Locale)}), 200);
}, {apiUrl, requiresAuth: true, requiredPermission: [Permissions.READ_MATCH_HIGHLIGHT.key]});

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const {iso3Locale} = await getTranslations();
    const w = adminMatchWords(iso3Locale);
    let data: unknown;
    try { data = await request.json(); } catch { return new ServerResponse(errorResponse({title: w.title, message: w.invalid}), 400); }
    try {
        const result = await prisma.$transaction(tx => saveAdminMatch(data, tx));
        for (const lng of ["ara", "heb", "eng"]) {
            revalidatePath(`/${lng}/home`); revalidatePath(`/${lng}/matches`);
            revalidatePath(`/${lng}/matches/${result.externalId}`); revalidatePath(`/${lng}/matches/${result.id}`);
        }
        await signalAppBackend("admin-match");
        return new ServerResponse(successResponse({data: result}), 200);
    } catch (error) {
        if (!(error instanceof MatchEditError)) throw error;
        const status = error.code === "conflict" ? 409 : error.code === "missing" ? 404 : 400;
        const message = error.code === "conflict" ? w.conflict : error.code === "invalidDate" ? w.invalidDate : w.invalid;
        return new ServerResponse(errorResponse({title: w.title, message}), status);
    }
}, {apiUrl, requiresAuth: true, requiredPermission: [Permissions.UPDATE_MATCH_HIGHLIGHT.key]});
