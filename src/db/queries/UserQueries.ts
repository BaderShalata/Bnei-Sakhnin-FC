import prisma from "@/custom_utils/prisma";
import {$Enums, Prisma, User} from "@/generated/prisma/client";
import withPrisma from "@/custom_utils/prismaUtil";
import {getPossibleMobileNumbers} from "@/custom_services/user/userServices";
import {GetAllUsersParams, GetAllUsersResult, } from "@/custom_models/admin/usersManagement/userManagmentModels";
import {searchByEmail, searchByMobile, searchByName} from "@/custom_services/admin/usersManagement/filterUsersServices";
import {preparePagination} from "@nextjs-shared/shared";
import {hashPassword, isValidUUID, type MultiLangValue} from "@nextjs-shared/shared";
import type {FilterModel} from "@nextjs-shared/shared";
import UserMediaPurpose = $Enums.UserMediaPurpose;

export const userArgs = {
    include: {
        userProfile: true,
        userEmails: {
            where: { throughDate: null },
            orderBy: { createdAt: "desc" },
            take: 1,
        },
        userMobiles: {
            where: { throughDate: null },
            orderBy: { createdAt: "desc" },
            take: 1,
        },
        userWhatsApps: {
            where: { throughDate: null },
            orderBy: { createdAt: "desc" },
            take: 1,
        },
        userPermissions: { include: { permission: true } },
        userRole: {
            include: {
                role: {
                    include: {
                        permissions: { include: { permission: true } },
                    },
                },
            },
        },
        blacklistedPermissions: true,
    },
} satisfies Prisma.UserDefaultArgs;

export type UserWithRelations = Prisma.UserGetPayload<typeof userArgs>;

export default class UserQueries {

    async getAllUsers(
        {pagination, withTotalCounts = false}: GetAllUsersParams = {}
    ): Promise<GetAllUsersResult | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.UserWhereInput[] = [];

            // generalSearch
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f: FilterModel): boolean =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== ""
            );
            if (generalSearch) {
                const s: string = (generalSearch.value as string).trim();
                whereAND.push({OR: [searchByName(s), searchByEmail(s), searchByMobile(s)]});
            }

            // userRole (roleId)
            const filterByUserRole: FilterModel | undefined = pagination?.filters?.find(
                (f: FilterModel): boolean => f.field.toLowerCase() === "userrole" && f.operation === "=" && typeof f.value === "string"
            );
            if (filterByUserRole && isValidUUID(filterByUserRole.value as string)) {
                whereAND.push({
                    userRole: {
                        some: {
                            throughDate: null,
                            roleId: filterByUserRole.value as string,
                        },
                    },
                });
            }

            // email
            const filterByEmail: FilterModel | undefined = pagination?.filters?.find(
                (f: FilterModel): boolean => f.field.toLowerCase() === "email" && f.operation === "=" && typeof f.value === "string"
            );
            if (filterByEmail) whereAND.push(searchByEmail(filterByEmail.value as string));

            // mobileNumber
            const filterByMobile: FilterModel | undefined = pagination?.filters?.find(
                (f: FilterModel): boolean => f.field.toLowerCase() === "mobilenumber" && f.operation === "=" && typeof f.value === "string"
            );
            if (filterByMobile) whereAND.push(searchByMobile(filterByMobile.value as string));

            // name
            const filterByName: FilterModel | undefined = pagination?.filters?.find(
                (f: FilterModel): boolean => f.field.toLowerCase() === "name" && f.operation === "=" && typeof f.value === "string"
            );
            if (filterByName) whereAND.push(searchByName(filterByName.value as string));

            const where: Prisma.UserWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy (allowlisted)
            const orderBy: Prisma.UserOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key: string = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                // username is not a field in your schema, so we skip it to avoid TS2353
            }
            if (orderBy.length === 0) orderBy.push({createdAt: "desc"});

            if (withTotalCounts) {
                // IMPORTANT: pass args INLINE to preserve Prisma's return-type inference
                const [data, totalCount] = await prisma.$transaction([
                    prisma.user.findMany({
                        skip,
                        take,
                        where,
                        orderBy,
                        ...userArgs, // includes relations => data is UserWithRelations[]
                    }),
                    prisma.user.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.user.findMany({
                skip,
                take,
                where,
                orderBy,
                ...userArgs,
            });
            return {data, totalCount: null};
        });
    }

    async getUserById(userId: string): Promise<UserWithRelations | null> {
        return withPrisma(() =>
            prisma.user.findUnique({
                where: {id: userId},
                ...userArgs,
            })
        );
    }

    async getUserByUsername(username: string): Promise<User | null> {
        const possibleMobileNumbers = getPossibleMobileNumbers(username);

        return withPrisma(() =>
            prisma.user.findFirst({
                where: {
                    OR: [
                        {userEmails: {some: {email: username, throughDate: null}}},
                        {
                            userMobiles: {
                                some: {mobileNumber: {in: possibleMobileNumbers}, throughDate: null},
                            },
                        },
                    ],
                },
            })
        );
    }

    async isSuperAdmin(userId: string): Promise<boolean> {
        const roles = await withPrisma(() =>
            prisma.userRole.findMany({
                where: {
                    userId,
                    throughDate: null,
                    role: {hasAllPermissions: true},
                },
            })
        );
        return (roles?.length ?? 0) > 0;
    }

    async saveUser(
        {
            userId: initialUserId,
            firstName,
            lastName,
            email,
            mobileNumber,
            newPassword,
            whatsAppNumber,
            profilePicture, // mediaId or null/undefined
            userRoles,
            userPermissions,
            assignedByUserId,
        }: {
            userId?: string;
            firstName: MultiLangValue;
            lastName: MultiLangValue;
            email: string;
            mobileNumber: string;
            newPassword: string | null | undefined;
            whatsAppNumber: string | null;
            profilePicture: string | null | undefined;
            userRoles: string[];
            userPermissions: string[];
            assignedByUserId: string;
        }
    ): Promise<UserWithRelations | null> {
        return withPrisma(async () => {
            const now = new Date();

            // Normalize inputs
            const emailNorm: string = (email ?? "").trim().toLowerCase();
            const mobileCandidates: string[] = getPossibleMobileNumbers(mobileNumber ?? "");
            const waCandidates: string[] = getPossibleMobileNumbers(whatsAppNumber ?? "");
            const assignedById: string | undefined = isValidUUID(assignedByUserId) ? assignedByUserId : undefined;

            const nonEmpty = (s?: string | null): s is string =>
                typeof s === "string" && s.trim() !== "";

            const dedupeValidUUIDs = (ids: string[]): string[] =>
                Array.from(new Set(ids.filter((id) => isValidUUID(id))));

            const roleIds: string[] = dedupeValidUUIDs(userRoles ?? []);
            const permissionIds: string[] = dedupeValidUUIDs(userPermissions ?? []);

            return prisma.$transaction(async (tx) => {
                // Helper: set/clear user's personal photo via UserMedia pivot (effective-dated)
                const setPersonalPhoto = async (uid: string, mediaId?: string | null): Promise<void> => {
                    // read current active link
                    const current = await tx.userMedia.findFirst({
                        where: {
                            userId: uid,
                            purpose: UserMediaPurpose.PERSONAL_PHOTO,
                            throughDate: null,
                        },
                        select: {id: true, mediaId: true},
                    });

                    // If clearing (no mediaId) => close current if exists
                    if (!nonEmpty(mediaId)) {
                        if (current) {
                            await tx.userMedia.update({
                                where: {id: current.id},
                                data: {throughDate: now},
                            });
                        }
                        return;
                    }

                    // If the same media is already active => do nothing (idempotent)
                    if (current?.mediaId === mediaId) return;

                    // Otherwise, close current active (if any) and create a new link
                    if (current) {
                        await tx.userMedia.update({
                            where: {id: current.id},
                            data: {throughDate: now},
                        });
                    }

                    // Ensure media exists before linking
                    const mediaExists = await tx.media.findUnique({
                        where: {id: mediaId},
                        select: {id: true},
                    });
                    if (!mediaExists) throw new Error("Invalid personal photo id: media not found.");

                    await tx.userMedia.create({
                        data: {
                            userId: uid,
                            mediaId,
                            purpose: UserMediaPurpose.PERSONAL_PHOTO,
                            grantedAt: now,
                            // throughDate remains NULL (active)
                        },
                    });
                };

                let targetUserId: string | undefined =
                    initialUserId && isValidUUID(initialUserId) ? initialUserId : undefined;

                // ---------- Uniqueness checks against ACTIVE rows (throughDate = null) ----------
                if (nonEmpty(emailNorm)) {
                    const other = await tx.userEmails.findFirst({
                        where: {
                            email: emailNorm,
                            throughDate: null,
                            ...(targetUserId ? {userId: {not: targetUserId}} : {}),
                        },
                        select: {userId: true},
                    });
                    if (other) throw new Error("Email is already used by another user.");
                }

                if (mobileCandidates.length && nonEmpty(mobileNumber)) {
                    const other = await tx.userMobiles.findFirst({
                        where: {
                            mobileNumber: {in: mobileCandidates},
                            throughDate: null,
                            ...(targetUserId ? {userId: {not: targetUserId}} : {}),
                        },
                        select: {userId: true},
                    });
                    if (other) throw new Error("Mobile number is already used by another user.");
                }

                if (waCandidates.length && nonEmpty(whatsAppNumber)) {
                    const other = await tx.userWhatsApps.findFirst({
                        where: {
                            mobileNumber: {in: waCandidates},
                            throughDate: null,
                            ...(targetUserId ? {userId: {not: targetUserId}} : {}),
                        },
                        select: {userId: true},
                    });
                    if (other) throw new Error("WhatsApp number is already used by another user.");
                }

                // Validate referenced Role/Permission ids (optional)
                if (roleIds.length) {
                    const count = await tx.role.count({where: {id: {in: roleIds}}});
                    if (count !== roleIds.length) throw new Error("One or more Role IDs are invalid.");
                }
                if (permissionIds.length) {
                    const count = await tx.permission.count({where: {id: {in: permissionIds}}});
                    if (count !== permissionIds.length) throw new Error("One or more Permission IDs are invalid.");
                }

                // ---------- Create ----------
                if (!targetUserId) {
                    const created = await tx.user.create({
                        data: {
                            userProfile: {
                                create: {firstName, lastName},
                            },
                        },
                    });

                    const uid: string = created.id;

                    if (nonEmpty(emailNorm)) {
                        await tx.userEmails.create({data: {userId: uid, email: emailNorm}});
                    }
                    if (mobileCandidates.length && nonEmpty(mobileNumber)) {
                        await tx.userMobiles.create({data: {userId: uid, mobileNumber: mobileCandidates[0]}});
                    }
                    if (waCandidates.length && nonEmpty(whatsAppNumber)) {
                        await tx.userWhatsApps.create({data: {userId: uid, mobileNumber: waCandidates[0]}});
                    }

                    // Password (active)
                    {
                        const newPwd = newPassword;
                        if (nonEmpty(newPwd)) {
                            const hashed: string = await hashPassword(newPwd.trim());
                            await tx.userPasswords.create({data: {userId: uid, password: hashed}});
                        }
                    }

                    // Roles (active rows with grantedAt & assignedById)
                    if (roleIds.length) {
                        await tx.userRole.createMany({
                            data: roleIds.map((roleId) => ({
                                userId: uid,
                                roleId,
                                grantedAt: now,
                                assignedById: assignedById ?? null,
                            })),
                            skipDuplicates: true,
                        });
                    }

                    // Permissions (active rows with grantedAt & assignedById)
                    if (permissionIds.length) {
                        await tx.userPermissions.createMany({
                            data: permissionIds.map((permissionId) => ({
                                userId: uid,
                                permissionId,
                                grantedAt: now,
                                assignedById: assignedById ?? null,
                            })),
                            skipDuplicates: true,
                        });
                    }

                    // Personal photo via UserMedia pivot
                    await setPersonalPhoto(uid, profilePicture);

                    targetUserId = uid; // for final read
                }
                // ---------- Update ----------
                else {
                    const uid: string = targetUserId;

                    // Upsert 1:1 profile JSON
                    await tx.user.update({
                        where: {id: uid},
                        data: {
                            userProfile: {
                                upsert: {
                                    create: {firstName, lastName},
                                    update: {firstName, lastName},
                                },
                            },
                        },
                    });

                    // Email (versioning)
                    const currentEmail = await tx.userEmails.findFirst({
                        where: {userId: uid, throughDate: null},
                        orderBy: {createdAt: "desc"},
                    });
                    const currentEmailNorm = (currentEmail?.email ?? "").toLowerCase();
                    if (nonEmpty(emailNorm) && emailNorm !== currentEmailNorm) {
                        if (currentEmail) {
                            await tx.userEmails.update({where: {id: currentEmail.id}, data: {throughDate: now}});
                        }
                        await tx.userEmails.create({data: {userId: uid, email: emailNorm}});
                    }

                    // Mobile (versioning; empty input closes active)
                    const currentMobile = await tx.userMobiles.findFirst({
                        where: {userId: uid, throughDate: null},
                        orderBy: {createdAt: "desc"},
                    });
                    const mobileChanged =
                        nonEmpty(mobileNumber) &&
                        (!currentMobile || !mobileCandidates.includes(currentMobile.mobileNumber));

                    if (mobileChanged) {
                        if (currentMobile) {
                            await tx.userMobiles.update({where: {id: currentMobile.id}, data: {throughDate: now}});
                        }
                        await tx.userMobiles.create({data: {userId: uid, mobileNumber: mobileCandidates[0]}});
                    } else if (!nonEmpty(mobileNumber) && currentMobile) {
                        await tx.userMobiles.update({where: {id: currentMobile.id}, data: {throughDate: now}});
                    }

                    // WhatsApp (versioning; empty input closes active)
                    const currentWA = await tx.userWhatsApps.findFirst({
                        where: {userId: uid, throughDate: null},
                        orderBy: {createdAt: "desc"},
                    });
                    const waChanged =
                        nonEmpty(whatsAppNumber) &&
                        (!currentWA || !waCandidates.includes(currentWA.mobileNumber));

                    if (waChanged) {
                        if (currentWA) {
                            await tx.userWhatsApps.update({where: {id: currentWA.id}, data: {throughDate: now}});
                        }
                        await tx.userWhatsApps.create({data: {userId: uid, mobileNumber: waCandidates[0]}});
                    } else if (!nonEmpty(whatsAppNumber) && currentWA) {
                        await tx.userWhatsApps.update({where: {id: currentWA.id}, data: {throughDate: now}});
                    }

                    // Password rotation (if provided)
                    {
                        const newPwd = newPassword;
                        if (nonEmpty(newPwd)) {
                            await tx.userPasswords.updateMany({
                                where: {userId: uid, throughDate: null},
                                data: {throughDate: now},
                            });
                            const hashed: string = await hashPassword(newPwd.trim());
                            await tx.userPasswords.create({data: {userId: uid, password: hashed}});
                        }
                    }

                    // Sync Roles (add new, close removed)
                    const activeRoles = await tx.userRole.findMany({
                        where: {userId: uid, throughDate: null},
                        select: {roleId: true},
                    });
                    const currentRoleIds = new Set(activeRoles.map((r) => r.roleId));
                    const toAddRoles = roleIds.filter((id) => !currentRoleIds.has(id));
                    const toCloseRoles = [...currentRoleIds].filter((id) => !roleIds.includes(id));

                    if (toCloseRoles.length) {
                        await tx.userRole.updateMany({
                            where: {userId: uid, roleId: {in: toCloseRoles}, throughDate: null},
                            data: {throughDate: now},
                        });
                    }
                    if (toAddRoles.length) {
                        await tx.userRole.createMany({
                            data: toAddRoles.map((roleId) => ({
                                userId: uid,
                                roleId,
                                grantedAt: now,
                                assignedById: assignedById ?? null,
                            })),
                            skipDuplicates: true,
                        });
                    }

                    // Sync Permissions (add new, close removed)
                    const activePerms = await tx.userPermissions.findMany({
                        where: {userId: uid, throughDate: null},
                        select: {permissionId: true},
                    });
                    const currentPermIds = new Set(activePerms.map((p) => p.permissionId));
                    const toAddPerms = permissionIds.filter((id) => !currentPermIds.has(id));
                    const toClosePerms = [...currentPermIds].filter((id) => !permissionIds.includes(id));

                    if (toClosePerms.length) {
                        await tx.userPermissions.updateMany({
                            where: {userId: uid, permissionId: {in: toClosePerms}, throughDate: null},
                            data: {throughDate: now},
                        });
                    }
                    if (toAddPerms.length) {
                        await tx.userPermissions.createMany({
                            data: toAddPerms.map((permissionId) => ({
                                userId: uid,
                                permissionId,
                                grantedAt: now,
                                assignedById: assignedById ?? null,
                            })),
                            skipDuplicates: true,
                        });
                    }

                    // Personal photo via UserMedia pivot
                    await setPersonalPhoto(uid, profilePicture);
                }

                // Fresh read with relations
                const finalId = targetUserId as string;
                const saved = await tx.user.findUnique({
                    where: {id: finalId},
                    ...userArgs,
                });
                if (!saved) throw new Error("Failed to load user after save.");
                return saved;
            });
        });
    }

}
