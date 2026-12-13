import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse} from "@nextjs-shared/shared";
import {isValidUUID, successResponse} from "@nextjs-shared/shared";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import Permissions from "@/config/permissions";
import MatchQueries from "@/db/queries/MatchQueries";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/matches/lookup",
    requiresAuth: true,
    requiredPermission: [Permissions.READ_POST.key],
};

function toInt(s: string | null, fallback: number): number {
    const n = s ? Number(s) : NaN;
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : fallback;
}

function parseDateOrNull(s: string | null): Date | null {
    if (!s) return null;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
}

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp = request.nextUrl.searchParams;

    // Default values from query string
    const byIdRaw: string | null = sp.get("byId");
    let q: string | null = (sp.get("q") ?? "").trim() || null;
    let page: number = toInt(sp.get("page"), 1);
    let pageSize: number = toInt(sp.get("pageSize"), 20);
    const dateFrom: Date | null = parseDateOrNull(sp.get("dateFrom"));
    const dateTo: Date | null = parseDateOrNull(sp.get("dateTo"));

    const byId: string | null = byIdRaw && isValidUUID(byIdRaw) ? byIdRaw : null;

    // Optional: read PaginationRequestModel from body (ComboBox GetMoreData)
    let paginationBody: PaginationRequestModel | null = null;
    try {
        const json = await request.json();
        if (json && typeof json === "object" && "pagination" in json) {
            paginationBody = (json as { pagination?: PaginationRequestModel }).pagination ?? null;
        }
    } catch {
        // No body or invalid JSON – ignore and rely on query string only
    }

    if (paginationBody) {
        page = typeof paginationBody.page === "number" ? paginationBody.page : page;
        pageSize = typeof paginationBody.pageSize === "number" ? paginationBody.pageSize : pageSize;

        const filters = Array.isArray(paginationBody.filters) ? paginationBody.filters : [];
        const searchFilter = filters.find((f) => f.field === "search");
        if (searchFilter && typeof searchFilter.value === "string" && searchFilter.value.trim().length > 0) {
            q = searchFilter.value.trim();
        }

        // You can later map more filters (e.g., dateFrom/dateTo) if needed
    }

    const matchQueries = new MatchQueries();

    const {data, totalCount} = await matchQueries.lookupMatchesForSelect({
        byId,
        q: byId ? null : q,
        page,
        pageSize,
        dateFrom: byId ? null : dateFrom,
        dateTo: byId ? null : dateTo,
    });

    const payload = {
        data,
        pagination: {
            getMorePath: "/api/admin/matches/lookup",
            page,
            pageSize,
            totalCount,
            sorts: [],
            sortableFields: [],
            filters: [],
        },
    };

    return new ServerResponse(successResponse({data: payload}), 200);
}, apiConfig);
