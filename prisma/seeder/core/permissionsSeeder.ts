import {PrismaClient} from "@/generated/prisma/client";
import Permissions, {PermissionLabels} from "@/config/permissions";

export async function seedPermissions(prisma: PrismaClient) {
    // Seed permissions
    for (const permissionKey in Permissions) {
        if (Permissions.hasOwnProperty(permissionKey)) {
            const permissionConfig = Permissions[permissionKey as keyof typeof Permissions];

            // Check if the permission already exists
            const existingPermission = await prisma.permission.findFirst({
                where: {
                    permissionKey: permissionConfig.key
                }
            });

            // If the permission doesn't exist, create it
            if (!existingPermission) {
                await prisma.permission.create({
                    data: {
                        permissionKey: permissionConfig.key,
                        name: PermissionLabels[permissionConfig.key],
                        forAllRoles: permissionConfig.forAllRoles,
                        justForAdmin: permissionConfig.justForAdmin,
                        createdAt: new Date()
                    }
                });
            }
        }
    }
}
