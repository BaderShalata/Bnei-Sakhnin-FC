import {Prisma, PrismaClient} from "@/generated/prisma/client";
import {ALL_SLIDERS} from "@/config/sliders";

/**
 * Idempotent seed for Slider records based on config/sliders.ts
 * - Creates missing sliders.
 * - Updates the `name` JSON if it changed in config (does NOT override isActive).
 * - Respects admin toggling of `isActive` once created.
 */
export async function seedSliders(prisma: PrismaClient): Promise<void> {
    for (const def of ALL_SLIDERS) {
        const existing = await prisma.slider.findUnique({
            where: {key: def.key},
            select: {id: true, name: true, isActive: true},
        });

        if (!existing) {
            await prisma.slider.create({
                data: {
                    key: def.key,
                    name: def.name as Prisma.InputJsonValue,
                    // Use config default on first creation; afterwards we never override.
                    isActive: def.isActiveByDefault ?? true,
                },
            });
            continue;
        }

        // Keep isActive as-is to respect admin changes; only sync the name if it changed
        const currentName = existing.name ?? {};
        const desiredName = def.name ?? {};

        // Shallow JSON compare (sufficient for MultiLangValue)
        const needsNameUpdate =  JSON.stringify(currentName) !== JSON.stringify(desiredName);

        if (needsNameUpdate) {
            await prisma.slider.update({
                where: {id: existing.id},
                data: {name: desiredName as Prisma.InputJsonValue},
            });
        }
    }
}
