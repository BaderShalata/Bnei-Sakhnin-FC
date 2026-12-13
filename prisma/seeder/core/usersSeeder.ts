import {PrismaClient} from "@/generated/prisma/client";
import {AdminRoleKey} from "@/config/roles";
import {hashPassword} from "../seedUtils";
import {assignRoleToUser} from "@/custom_services/AuthenticationServices";

export async function seedUsers(prisma: PrismaClient) {

    const usersCount = await prisma.user.count();
    if (usersCount > 0) {
        console.log("👉 Users already exist, skipping seeding.");
        return;
    }

    const hashedPassword = await hashPassword("A@s102030");

    const adminUser = await prisma.user.create({
        data: {
            userEmails: {
                create: {
                    email: "admin@system",
                },
            },
            userMobiles: {
                create: {
                    mobileNumber: "+970598654657",
                },
            },
            userProfile: {
                create: {
                    firstName: {
                        ara: "مدير",
                        eng: "Admin",
                        heb: "מנהל",
                    },
                    lastName: {
                        ara: "النظام",
                        eng: "Of System",
                        heb: "המערכת",
                    },
                },
            },
            userPasswords: {
                create: [
                    {
                        password: hashedPassword,
                    },
                ],
            },
        },
    });

    if (adminUser) {
        await assignRoleToUser(adminUser.id, AdminRoleKey);
        console.log("✅ Admin user created successfully.");
    }
}
