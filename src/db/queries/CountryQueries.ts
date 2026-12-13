import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import {Prisma} from "@/generated/prisma/client";

/* ----------------------------------------------------------------------------
 * Prisma args & exported payload type
 * ---------------------------------------------------------------------------- */
export const countryArgs = {
    include: {
        countryCurrencies: false,
        countryLanguages: false,
        countryBlacklist: false,
        countryBanks: false,
        administrativeDivisions: false,
    },
} satisfies Prisma.CountryDefaultArgs;

export type CountryWithRelations = Prisma.CountryGetPayload<typeof countryArgs>;

/* ----------------------------------------------------------------------------
 * Contracts (محلية لعدم وجود models خاصة بالدول)
 * ---------------------------------------------------------------------------- */
export type GetAllCountriesResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllCountriesParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};

/* ----------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------- */

function nonEmptyString(v: unknown): v is string {
    return typeof v === "string" && v.trim().length > 0;
}

/* ----------------------------------------------------------------------------
 * Queries
 * ---------------------------------------------------------------------------- */
export default class CountryQueries {
    /* ------------------------------ getAll (list) ----------------------------- */
    async getAllCountries(
        {pagination, withTotalCounts = false}: GetAllCountriesParams = {},
    ): Promise<GetAllCountriesResult<CountryWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.CountryWhereInput[] = [];

            // generalSearch: يطابق id (uuid) أو alpha2/alpha3/numberCode (مطابقة حساسة للطول وغير حساسة لحالة الأحرف)
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );

            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.CountryWhereInput[] = [];
                if (isValidUUID(s)) {
                    or.push({id: s});
                }
                // alpha2: طول 2
                if (s.length === 2) {
                    or.push({alpha2Code: {equals: s.toUpperCase()}});
                }
                // alpha3: طول 3 (حروف)
                if (s.length === 3) {
                    or.push(
                        {alpha3Code: {equals: s.toUpperCase()}},
                        {numberCode: {equals: s}}, // رقم مكوّن من 3 خانات
                    );
                }
                // phonePrefix يبدأ بـ
                if (s.startsWith("+")) {
                    or.push({phonePrefix: {startsWith: s}});
                }
                if (or.length > 0) whereAND.push({OR: or});
            }

            // alpha2Code
            const byAlpha2 = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "alpha2code" && f.operation === "=" && typeof f.value === "string",
            );
            if (byAlpha2 && nonEmptyString(byAlpha2.value)) {
                whereAND.push({alpha2Code: byAlpha2.value.toUpperCase()});
            }

            // alpha3Code
            const byAlpha3 = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "alpha3code" && f.operation === "=" && typeof f.value === "string",
            );
            if (byAlpha3 && nonEmptyString(byAlpha3.value)) {
                whereAND.push({alpha3Code: byAlpha3.value.toUpperCase()});
            }

            // numberCode
            const byNumber = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "numbercode" && f.operation === "=" && typeof f.value === "string",
            );
            if (byNumber && nonEmptyString(byNumber.value)) {
                whereAND.push({numberCode: byNumber.value});
            }

            // phonePrefix
            const byPrefix = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "phoneprefix" && f.operation === "=" && typeof f.value === "string",
            );
            if (byPrefix && nonEmptyString(byPrefix.value)) {
                whereAND.push({phonePrefix: {startsWith: byPrefix.value}});
            }

            // build where
            const where: Prisma.CountryWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.CountryOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "alpha3code") orderBy.push({alpha3Code: s.operation});
                else if (key === "alpha2code") orderBy.push({alpha2Code: s.operation});
                else if (key === "numbercode") orderBy.push({numberCode: s.operation});
            }
            if (orderBy.length === 0) {
                orderBy.push({createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.country.findMany({skip, take, where, orderBy, ...countryArgs}),
                    prisma.country.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.country.findMany({skip, take, where, orderBy, ...countryArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async findCountryById(id: string): Promise<CountryWithRelations | null> {
        return withPrisma(() =>
            prisma.country.findUnique({
                where: {id},
                ...countryArgs,
            }),
        );
    }

    async findCountryByAlpha2(alpha2: string): Promise<CountryWithRelations | null> {
        return withPrisma(() =>
            prisma.country.findUnique({
                where: {alpha2Code: alpha2.toUpperCase()},
                ...countryArgs,
            }),
        );
    }

    async findCountryByAlpha3(alpha3: string): Promise<CountryWithRelations | null> {
        return withPrisma(() =>
            prisma.country.findUnique({
                where: {alpha3Code: alpha3.toUpperCase()},
                ...countryArgs,
            }),
        );
    }

    async findManyByIds(ids: readonly string[]): Promise<CountryWithRelations[] | null> {
        if (ids.length === 0) return [];
        return withPrisma(() =>
            prisma.country.findMany({
                where: {id: {in: ids as string[]}},
                ...countryArgs,
            }),
        );
    }
}
