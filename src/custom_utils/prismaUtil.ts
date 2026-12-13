import prisma from "@/custom_utils/prisma";

async function withPrisma<T>(operation: () => Promise<T>): Promise<T | null> {
    try {
        return await operation();
    } finally {
        if (prisma && process.env.NEXT_RUNTIME !== 'edge') {
            // await prisma.$disconnect();
        }
    }
}

export default withPrisma;