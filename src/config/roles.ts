export const AdminRoleKey = "administrator";

export const Roles = {
    ADMINISTRATOR: createRole({ key: AdminRoleKey, hasAllPermissions: true }),
    CLIENT: createRole({ key: "client" }),
} as const;

export const DefaultUserRole = Roles.CLIENT;

// For human-readable names (localization can also be added here)
export const RoleLabels = {
    [Roles.ADMINISTRATOR.key]: {
        ara: "مدير النظام",
        eng: "System Administrator",
        heb: "מנהל מערכת",
    },
    [Roles.CLIENT.key]: {
        ara: "مستخدم",
        eng: "Client",
        heb: "לקוח",
    },
};

interface ProcessedRole {
    key: string;
    hasAllPermissions?: boolean;
}

function createRole({ key, hasAllPermissions = false }: ProcessedRole): ProcessedRole {
    return {
        key,
        hasAllPermissions,
    };
}
