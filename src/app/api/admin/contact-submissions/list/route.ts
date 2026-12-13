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

import ContactSubmissionQueries from "@/db/queries/ContactSubmissionQueries";
import {contactsToRows} from "@/custom_services/admin/contact/formatTableData";
import type {ContactListInTableModel} from "@/custom_models/admin/contact/contactAdminModels";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/contact-submissions/list",
    requiresAuth: true,
    requiredPermission: [Permissions.READ_CONTACT_SUBMISSION.key],
};

export const GET = withAll(async (request: NextRequest) => {
    const sp = request.nextUrl.searchParams;
    const data: Partial<TableData> = parseSearchParamsToObject<Partial<TableData>>(sp);

    const filtersDef: Filters<TableData> = {}; // no-op sanitizer for now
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
        { fieldKey: "fullName", fieldName: t("fullName") },
    ];
    if (sanitizedData.pagination.sorts?.length === 0) {
        sanitizedData.pagination.sorts = [{ field: "createdAt", operation: "desc" }];
    }

    const queries = new ContactSubmissionQueries();
    const res = await queries.getAll({ pagination: sanitizedData.pagination, withTotalCounts: true });
    sanitizedData.pagination.totalCount = res?.totalCount;

    const rows: ContactListInTableModel[] = res ? await contactsToRows(res.data.map((d) => ({
        id: d.id,
        fullName: d.fullName,
        email: d.email,
        phone: d.phone,
        message: d.message,
        locale: d.locale,
        ip: d.ip,
        createdAt: d.createdAt,
    }))) : [];

    return new ServerResponse(
        successResponse<TableApiResponse<ContactListInTableModel>>({
            data: { pagination: sanitizedData.pagination, tableRows: rows },
        }),
        200
    );
});
import {ServerResponse} from "@nextjs-shared/shared";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
