import {PrismaClient} from "@/generated/prisma/client";
import {mediaUploadProcessesDB, RuleType} from "../data/project/mediaUploadProcessesDB";

export async function seedMediaUploadProcesses(prisma: PrismaClient) {
    for (const process of mediaUploadProcessesDB) {
        const {processKey, requiresAuth, rules} = process;

        const mediaUploadProcessRow = await prisma.mediaUploadProcess.upsert({
            where: {processKey},
            update: {requiresAuth: requiresAuth ?? false},
            create: {
                processKey,
                requiresAuth: requiresAuth ?? false,
            },
        });

        if (mediaUploadProcessRow.id) {
            // Fetch all existing rules for this process
            const existingRules = await prisma.mediaUploadProcessRule.findMany({
                where: {
                    MediaUploadProcessId: mediaUploadProcessRow.id,
                },
            });

            const isSameRule = (rule1: RuleType, rule2: RuleType): boolean => {
                const keys = Object.keys(rule1) as Array<keyof RuleType>;
                for (const key of keys) {
                    const value1 = rule1[key];
                    const value2 = rule2[key];

                    // Handle array comparison
                    if (Array.isArray(value1) && Array.isArray(value2)) {
                        if (value1.length !== value2.length) return false;
                        const sorted1 = [...value1].sort();
                        const sorted2 = [...value2].sort();
                        for (let i = 0; i < sorted1.length; i++) {
                            if (sorted1[i] !== sorted2[i]) return false;
                        }
                    } else {
                        if (value1 !== value2) return false;
                    }
                }
                return true;
            };

            const duplicateFound = existingRules.some(existing => isSameRule(rules, existing));

            if (!duplicateFound) {
                await prisma.mediaUploadProcessRule.create({
                    data: {
                        MediaUploadProcessId: mediaUploadProcessRow.id,
                        ...rules
                    }
                });
            }
        }
    }
}

