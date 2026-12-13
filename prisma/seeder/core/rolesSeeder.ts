import {PrismaClient} from "@/generated/prisma/client";
import {RoleLabels, Roles} from "@/config/roles";
import Permissions from "@/config/permissions";

export async function seedRoles(prisma: PrismaClient) {
    for (const roleKey in Roles) {
        if (Roles.hasOwnProperty(roleKey)) {
            const roleConfig = Roles[roleKey as keyof typeof Roles];

            // Check if the role already exists
            const existingRole = await prisma.role.findFirst({
                where: {
                    roleKey: roleConfig.key
                }
            });

            if (existingRole) continue;  // Skip seeding for this role if it already exists

            // Create the role without permissions
            const createdRole = await prisma.role.create({
                data: {
                    roleKey: roleConfig.key,
                    name: RoleLabels[roleConfig.key],
                    hasAllPermissions: roleConfig.hasAllPermissions,
                    createdAt: new Date()
                }
            });

            for (const permKey in Permissions) {
                if (Permissions.hasOwnProperty(permKey)) {
                    const permissionConfig = Permissions[permKey as keyof typeof Permissions];
                    if (permissionConfig.forAllRoles && (!roleConfig.hasAllPermissions)) {
                        const dbPermission = await prisma.permission.findFirst({
                            where: {
                                permissionKey: permissionConfig.key
                            }
                        });

                        if (dbPermission) {
                            const existingRolePermission = await prisma.rolePermission.findFirst({
                                where: {
                                    roleId: createdRole.id,
                                    permissionId: dbPermission.id
                                }
                            });

                            if (!existingRolePermission) {
                                await prisma.rolePermission.create({
                                    data: {
                                        roleId: createdRole.id,
                                        permissionId: dbPermission.id
                                    }
                                });
                            }
                        }
                    }
                }
            }
        }
    }
}
