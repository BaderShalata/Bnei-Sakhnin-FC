import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {getTranslations} from "@/app/i18n/server_translation";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import type {TableApiResponse, TableData} from "@nextjs-shared/shared";
import {RouteConfigModel} from "@/models/core/routeConfigModes";
import {injectReadableValuesAsync} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import type {FilterModel} from "@nextjs-shared/shared";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

import NewsletterSubscriptionQueries from "@/db/queries/NewsletterSubscriptionQueries";
import {newslettersToRows} from "@/custom_services/admin/newsletter/formatTableData";
import type {NewsletterListInTableModel} from "@/custom_models/admin/newsletter/newsletterAdminModels";
import {ServerResponse} from "@nextjs-shared/shared";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/newsletter-subscriptions/list",
    requiresAuth: true,
    requiredPermission: [Permissions.READ_NEWSLETTER_SUBSCRIPTION.key],
};

export const GET = withAll(async (request: NextRequest) => {
    const sp = request.nextUrl.searchParams;
    const data: Partial<TableData> = parseSearchParamsToObject<Partial<TableData>>(sp);

    const filtersDef: Filters<TableData> = {};
    const sanitizedData: Partial<TableData> = sanitize(data as Partial<TableData>, filtersDef);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (_request: NextRequest, sanitizedData: Partial<TableData>) => {
    const {t} = await getTranslations();

    if (!sanitizedData.pagination) {
        return new ServerResponse(errorResponse({}), 400);
    }

    if (!sanitizedData.pagination.filters) sanitizedData.pagination.filters = [];
    const filters: FilterModel[] = sanitizedData.pagination.filters;

    await injectReadableValuesAsync({ filters, resolvers: {} });

    sanitizedData.pagination.sortableFields = [
        { fieldKey: "createdAt", fieldName: t("createdAt") },
        { fieldKey: "updatedAt", fieldName: t("updatedAt") },
        { fieldKey: "email", fieldName: t("email") },
    ];
    if (sanitizedData.pagination.sorts?.length === 0) {
        sanitizedData.pagination.sorts = [{ field: "createdAt", operation: "desc" }];
    }

    const queries = new NewsletterSubscriptionQueries();
    const res = await queries.getAll({ pagination: sanitizedData.pagination, withTotalCounts: true });
    sanitizedData.pagination.totalCount = res?.totalCount;

    const rows: NewsletterListInTableModel[] = res ? await newslettersToRows(res.data.map((d) => ({
        id: d.id,
        email: d.email,
        locale: d.locale,
        ip: d.ip,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
    }))) : [];

    return new ServerResponse(
        successResponse<TableApiResponse<NewsletterListInTableModel>>({
            data: { pagination: sanitizedData.pagination, tableRows: rows },
        }),
        200
    );
});
