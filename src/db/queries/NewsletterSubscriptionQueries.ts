import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import type {Prisma} from "@/generated/prisma/client";
import {preparePagination} from "@nextjs-shared/shared";
import type {GetAllNewsletterParams, GetAllNewsletterResult} from "@/custom_models/admin/newsletter/newsletterAdminModels";

export default class NewsletterSubscriptionQueries {
    async upsertByEmail(
        { email, locale, ip, userAgent, userId }: {
            email: string;
            locale: string | null;
            ip: string | null;
            userAgent: string | null;
            userId: string | null;
        }
    ): Promise<Prisma.NewsletterSubscriptionGetPayload<object> | null> {
        return withPrisma(() =>
            prisma.newsletterSubscription.upsert({
                where: { email },
                update: { locale, ip, userAgent, userId },
                create: { email, locale, ip, userAgent, userId },
            })
        );
    }

    async getById(id: string): Promise<Prisma.NewsletterSubscriptionGetPayload<object> | null> {
        return withPrisma(() => prisma.newsletterSubscription.findUnique({ where: { id } }));
    }

    async deleteById(id: string): Promise<void> {
        await withPrisma(() => prisma.newsletterSubscription.delete({ where: { id } }));
    }

    async getAll({ pagination, withTotalCounts = false }: GetAllNewsletterParams = {}): Promise<GetAllNewsletterResult | null> {
        return withPrisma(async () => {
            const { skip, take } = preparePagination(pagination);

            const whereAND: Prisma.NewsletterSubscriptionWhereInput[] = [];

            const generalSearch = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "generalsearch" && f.operation === "=" && typeof f.value === "string" && f.value.trim() !== ""
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                whereAND.push({
                    OR: [
                        { email: { contains: s, mode: "insensitive" } },
                        { ip: { contains: s, mode: "insensitive" } },
                        { locale: { contains: s, mode: "insensitive" } },
                    ],
                });
            }

            const emailFilter = pagination?.filters?.find((f) => f.field.toLowerCase() === "email" && f.operation === "=" && typeof f.value === "string");
            if (emailFilter) whereAND.push({ email: { contains: emailFilter.value as string, mode: "insensitive" } });

            const where: Prisma.NewsletterSubscriptionWhereInput = whereAND.length ? { AND: whereAND } : {};
            const orderBy: Prisma.NewsletterSubscriptionOrderByWithRelationInput[] = [];

            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({ createdAt: s.operation });
                if (key === "updatedat") orderBy.push({ updatedAt: s.operation });
                if (key === "email") orderBy.push({ email: s.operation });
            }
            if (orderBy.length === 0) orderBy.push({ createdAt: "desc" });

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.newsletterSubscription.findMany({ skip, take, where, orderBy }),
                    prisma.newsletterSubscription.count({ where }),
                ]);
                return { data, totalCount };
            }

            const data = await prisma.newsletterSubscription.findMany({ skip, take, where, orderBy });
            return { data, totalCount: null };
        });
    }
}
