import { PrismaClient } from "@/generated/prisma/client";
import { languages } from "../data/core/languagesDB";

export async function seedLanguages(prisma: PrismaClient) {
    for (const language of languages) {
        const {
            name,
            iso639v1,
            iso639v2T,
            iso639v2B,
            iso639v3,
            isRTL,
        } = language;

        await prisma.language.upsert({
            where: { iso639v1 },
            update: {},
            create: {
                name,
                iso639v1,
                iso639v2T,
                iso639v2B,
                iso639v3,
                isRTL,
            },
        });
    }
}
