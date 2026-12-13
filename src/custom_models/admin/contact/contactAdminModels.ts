import type {Prisma} from "@/generated/prisma/client";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {MediaFileViewModel} from "@nextjs-shared/shared";

/** Base list row for contact submissions table */
export interface ContactListModel {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    messageShort: string;
    locale: string | null;
    ip: string | null;
    createdAt: string; // pre-formatted date string for table
}

export interface ContactListInTableModel extends ContactListModel, RowMeta<string, ContactListInTableModel> {}

/** Data passed to view modal */
export interface ViewContactData {
    submissionId?: string | null;
}

/** Payload returned from /data endpoint for view modal */
export interface ViewContactResponseModel {
    submissionId: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    message: string;
    imageFile?: MediaFileViewModel | null;
    locale: string | null;
    ip: string | null;
    userAgent: string | null;
    createdAt: string;
    replySubject: string;
    replyBody: string;
    mailtoHref: string | null; // null if no email provided
}

/** Wrapper used by useModalEntityForm generic */
export type ResOfViewContactFormData = FormDataResponseModel<Record<string, never>, ViewContactResponseModel>;

/** Server query types */
export type GetAllContactsResult = {
    data: Prisma.ContactSubmissionGetPayload<{}>[];
    totalCount: number | null;
};
export type GetAllContactsParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
