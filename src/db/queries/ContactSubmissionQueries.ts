import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {Prisma} from "@/generated/prisma/client";
import type {FilterModel} from "@nextjs-shared/shared";
import {preparePagination} from "@nextjs-shared/shared";
import type {GetAllContactsParams, GetAllContactsResult} from "@/custom_models/admin/contact/contactAdminModels";

const contactArgs = {
    include: {
        imageMedia: { include: { server: true } },
    },
} satisfies Prisma.ContactSubmissionDefaultArgs;

export default class ContactSubmissionQueries {
    async create(data: Prisma.ContactSubmissionCreateInput): Promise<Prisma.ContactSubmissionGetPayload<typeof contactArgs> | null> {
        return withPrisma(() => prisma.contactSubmission.create({data, ...contactArgs}));
    }

    async getById(id: string): Promise<Prisma.ContactSubmissionGetPayload<typeof contactArgs> | null> {
        return withPrisma(() => prisma.contactSubmission.findUnique({where: {id}, ...contactArgs}));
    }

    async deleteById(id: string): Promise<void> {
        await withPrisma(() => prisma.contactSubmission.delete({where: {id}}));
    }

    async getAll({pagination, withTotalCounts = false}: GetAllContactsParams = {}): Promise<GetAllContactsResult | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.ContactSubmissionWhereInput[] = [];

            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "generalsearch" && f.operation === "=" && typeof f.value === "string" && f.value.trim() !== ""
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                whereAND.push({
                    OR: [
                        {fullName: {contains: s, mode: "insensitive"}},
                        {email: {contains: s, mode: "insensitive"}},
                        {phone: {contains: s, mode: "insensitive"}},
                        {message: {contains: s, mode: "insensitive"}},
                    ],
                });
            }

            const emailFilter = pagination?.filters?.find((f) => f.field.toLowerCase() === "email" && f.operation === "=" && typeof f.value === "string");
            if (emailFilter) whereAND.push({email: {contains: emailFilter.value as string, mode: "insensitive"}});

            const phoneFilter = pagination?.filters?.find((f) => f.field.toLowerCase() === "phone" && f.operation === "=" && typeof f.value === "string");
            if (phoneFilter) whereAND.push({phone: {contains: phoneFilter.value as string, mode: "insensitive"}});

            const localeFilter = pagination?.filters?.find((f) => f.field.toLowerCase() === "locale" && f.operation === "=" && typeof f.value === "string");
            if (localeFilter) whereAND.push({locale: {equals: (localeFilter.value as string) || null}});

            const where: Prisma.ContactSubmissionWhereInput = whereAND.length ? {AND: whereAND} : {};

            const orderBy: Prisma.ContactSubmissionOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                if (key === "fullname") orderBy.push({fullName: s.operation});
            }
            if (orderBy.length === 0) orderBy.push({createdAt: "desc"});

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.contactSubmission.findMany({skip, take, where, orderBy, ...contactArgs}),
                    prisma.contactSubmission.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.contactSubmission.findMany({skip, take, where, orderBy, ...contactArgs});
            return {data, totalCount: null};
        });
    }
}
