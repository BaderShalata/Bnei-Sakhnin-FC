import prisma from "@/custom_utils/prisma";

export async function assignRoleToUser(userId: string, roleKey: string) {
    // Fetch the role ID based on the roleKey
    const role = await prisma?.role.findUnique({
        where: { roleKey: roleKey },
        select: { id: true }
    });

    if (!role) {
        throw new Error("Role not found for provided roleKey");
    }

    // Connect the user to the role using the UserRole join table
    await prisma?.userRole.create({
        data: {
            userId: userId,
            roleId: role.id,
        }
    });
}