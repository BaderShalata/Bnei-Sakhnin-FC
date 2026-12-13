import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import type {Prisma} from "@/generated/prisma/client";

/** Base list row for newsletter subscriptions table */
export interface NewsletterListModel {
    id: string;
    email: string;
    locale: string | null;
    ip: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface NewsletterListInTableModel extends NewsletterListModel, RowMeta<string, NewsletterListInTableModel> {}

/** Data passed to view modal (read-only) */
export interface ViewNewsletterData {
    subscriptionId?: string | null;
}

export interface ViewNewsletterResponseModel {
    subscriptionId: string;
    email: string;
    locale: string | null;
    ip: string | null;
    userAgent: string | null;
    createdAt: string;
    updatedAt: string;
}

export type ResOfViewNewsletterFormData = FormDataResponseModel<Record<string, never>, ViewNewsletterResponseModel>;

export type GetAllNewsletterResult = {
    data: Prisma.NewsletterSubscriptionGetPayload<{}>[];
    totalCount: number | null;
};
export type GetAllNewsletterParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
