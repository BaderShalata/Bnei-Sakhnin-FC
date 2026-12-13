import {Area, Country, Prisma, PrismaClient} from "@/generated/prisma/client";
import {countries, SubAdministrative} from "../data/addons/countriesDB";
import {ConsoleUtils} from "../seedUtils";
import type {MultiLangValue} from "../seedUtils";

/** ÙŠØ­ÙˆÙ‘Ù„ Ø£ÙŠ Ù‚ÙŠÙ…Ø© Ø¥Ù„Ù‰ JSON ØµØ§Ù„Ø­ Ù„Ù€ Prisma (ÙˆÙŠØ²ÙŠÙ„ undefined/Functions/Symbols) */
const toInputJson = (v: unknown): Prisma.InputJsonValue =>
    JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;

/** ÙŠØªØ­Ù‚Ù‘Ù‚ Ù…Ù† Ø£Ù† Ø§Ù„Ù‚ÙŠÙ…Ø© Ù…ØµÙÙˆÙØ© Ø£Ø±Ù‚Ø§Ù…Ø› ÙŠØ­Ø§ÙˆÙ„ ØªØ­ÙˆÙŠÙ„ strings Ø¥Ù„Ù‰ Ø£Ø±Ù‚Ø§Ù… */
const toNumberArray = (v: unknown): number[] | undefined => {
    if (!Array.isArray(v)) return undefined;
    const out: number[] = [];
    for (const x of v) {
        const n = typeof x === "number" ? x : Number(x);
        if (!Number.isFinite(n)) return undefined;
        out.push(n);
    }
    return out;
};

export async function seedCountries(prisma: PrismaClient) {
    for (const country of countries) {
        const {blackList, subAdministrative, ...countryData} = country;

        const c = {
            name: countryData.name ?? {},
            alternativeName: countryData.alternativeName ?? {},
            alpha2Code: countryData.alpha2Code ?? "",
            alpha3Code: countryData.alpha3Code ?? "",
            numberCode: countryData.numberCode ?? "",
            phonePrefix: countryData.phonePrefix ?? "",
        };

        // ensure country (skip if exists)
        const createdCountry = await ensureCountry(prisma, c);

        // ensure country blacklist rows
        if (blackList?.length) {
            for (const listKey of blackList) {
                await ensureCountryBlacklist(prisma, createdCountry.id, listKey);
            }
        }

        // recurse into sub-administrative
        if (subAdministrative?.length) {
            for (const subAdmin of subAdministrative) {
              //  await seedSubAdmin(prisma, subAdmin, createdCountry, null);
            }
        }
    }
}

async function ensureCountry(
    prisma: PrismaClient,
    c: {
        name: MultiLangValue;
        alternativeName: MultiLangValue;
        alpha2Code: string;
        alpha3Code: string;
        numberCode: string;
        phonePrefix: string;
    }
): Promise<Country> {
    let existing: Country | null = null;

    // Prefer exact unique codes if present (order matters)
    if (c.alpha2Code) {
        existing = await prisma.country.findUnique({where: {alpha2Code: c.alpha2Code}});
    }
    if (!existing && c.alpha3Code) {
        existing = await prisma.country.findUnique({where: {alpha3Code: c.alpha3Code}});
    }
    if (!existing && c.numberCode) {
        existing = await prisma.country.findUnique({where: {numberCode: c.numberCode}});
    }
    // Fallback by JSON name (strict equality)
    if (!existing) {
        existing = await prisma.country.findFirst({
            where: {name: {equals: c.name}},
        });
    }

    if (existing) return existing;

    return prisma.country.create({data: c});
}

async function ensureCountryBlacklist(
    prisma: PrismaClient,
    countryId: string,
    listKey: string
) {
    const exists = await prisma.countryBlacklist.findFirst({
        where: {countryId, listKey},
    });

    if (!exists) {
        await prisma.countryBlacklist.create({
            data: {countryId, listKey},
        });
    }
}

async function seedSubAdmin(
    prisma: PrismaClient,
    subAdmin: SubAdministrative,
    country?: Country | null,
    area?: Area | null
) {
    if (!subAdmin.childDivisionTypeKey) return;

    const type = await prisma.administrativeDivisionType.findUnique({
        where: {typeKey: subAdmin.childDivisionTypeKey},
    });

    if (!type) {
        ConsoleUtils.error(`There is no type with key ${subAdmin.childDivisionTypeKey}`);
        return;
    }

    const x = {
        name: subAdmin.name ?? {},
        fromDate: subAdmin.fromDate ? new Date(subAdmin.fromDate) : null,
        throughDate: subAdmin.throughDate ? new Date(subAdmin.throughDate) : null,
        countryId: country ? country.id : null,
        areaId: area ? area.id : null,
        childDivisionTypeId: type.id,
    };

    // ensure administrative division (skip if exists)
    const createdSubAdmin = await ensureAdministrativeDivision(prisma, x);

    // ensure areas
    for (const ar of subAdmin.areas ?? []) {
        const {subAdministrative: childSubs, hasc, ...areaData} = ar;
        const areaObj = await ensureArea(prisma, createdSubAdmin.id, {
            name: areaData.name ?? {},
            alternativeName: areaData.alternativeName ?? {},
            additionalData: areaData.additionalData ?? {},
            hasc: hasc ? fixHASC(hasc) : null,
            boundingBox: areaData.boundingBox ?? [],
        });

        if (areaObj && childSubs?.length) {
            for (const child of childSubs) {
              //  await seedSubAdmin(prisma, child, null, areaObj);
            }
        }
    }
}

async function ensureAdministrativeDivision(
    prisma: PrismaClient,
    d: {
        name: MultiLangValue;
        fromDate: Date | null;
        throughDate: Date | null;
        countryId: string | null;
        areaId: string | null;
        childDivisionTypeId: string;
    }
) {
    const existing = await prisma.administrativeDivisions.findFirst({
        where: {
            childDivisionTypeId: d.childDivisionTypeId,
            countryId: d.countryId, // explicit null matches null
            areaId: d.areaId,       // explicit null matches null
            name: {equals: d.name},
        },
    });

    if (existing) return existing;

    return prisma.administrativeDivisions.create({data: d});
}

async function ensureArea(
    prisma: PrismaClient,
    administrativeDivisionId: string,
    a: {
        name:MultiLangValue;
        alternativeName: MultiLangValue;
        additionalData: Record<string, unknown>;
        hasc: string | null;
        boundingBox: unknown[];
    }
) {
    let existing: Area | null = null;

    if (a.hasc) {
        // Prefer HASC if present
        existing = await prisma.area.findFirst({
            where: {hasc: a.hasc},
        });
    }

    if (!existing) {
        existing = await prisma.area.findFirst({
            where: {
                administrativeDivisionId,
                name: {equals: a.name},
            },
        });
    }

    if (existing) return existing;

    return prisma.area.create({
        data: {
            administrativeDivisionId,
            name: toInputJson(a.name),
            alternativeName: toInputJson(a.alternativeName),
            // Ø¥Ù† ÙƒØ§Ù†Øª ØºÙŠØ± Ù…ÙˆØ¬ÙˆØ¯Ø©ØŒ ØªØ¬Ø§Ù‡Ù„ Ø§Ù„Ø­Ù‚Ù„ (undefined) Ø¨Ø¯Ù„ ØªÙ…Ø±ÙŠØ± null
            additionalData: a.additionalData === undefined ? undefined : toInputJson(a.additionalData),
            hasc: a.hasc ?? null,
            // Ø¥Ù…Ù‘Ø§ Ù…ØµÙÙˆÙØ© Ø£Ø±Ù‚Ø§Ù… Ù…Ø¨Ø§Ø´Ø±Ø©ØŒ Ø£Ùˆ Ø§Ø³ØªØ®Ø¯Ù… { set } Ù„Ø­Ù‚ÙˆÙ„ Ø§Ù„Ù€ scalar lists
            // Ø§Ø®ØªØ± Ø£Ø­Ø¯ Ø§Ù„Ø³Ø·Ø±ÙŠÙ† Ø§Ù„ØªØ§Ù„ÙŠÙŠÙ†:
            // boundingBox: toNumberArray(a.boundingBox) ?? undefined,
            boundingBox: (() => {
                const nums = toNumberArray(a.boundingBox);
                return nums ? {set: nums} : undefined;
            })(),
        },
    });

}

function fixHASC(hasc: string) {
    return hasc.replace(/-/g, ".").toUpperCase();
}
