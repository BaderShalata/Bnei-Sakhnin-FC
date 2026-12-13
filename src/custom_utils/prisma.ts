import {PrismaClient} from "@/generated/prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";

type GlobalWithPrisma = typeof globalThis & {
    prisma?: PrismaClient;
};

const globalForPrisma = globalThis as GlobalWithPrisma;

let prisma: PrismaClient;

if (typeof window === "undefined" && process.env.NEXT_RUNTIME !== "edge") {
    if (!globalForPrisma.prisma) {
        const adapter = new PrismaPg({
            connectionString: process.env.DATABASE_URL ?? "",
        });

        globalForPrisma.prisma = new PrismaClient({adapter});
    }

    prisma = globalForPrisma.prisma;
} else {
    prisma = null as unknown as PrismaClient;
}

export default prisma;
