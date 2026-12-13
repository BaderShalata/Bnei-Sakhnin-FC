import * as jose from "jose";
import {BASE_URL, ErrorCodes, JWT_ACCESS_TOKEN_EXPIRATION_TIME_HOURS, JWT_ALGORITHM, JWT_NAME, JWT_PASSWORD_NAME, JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS, JWT_SECRET
} from "@/constants";
import {errorResponse, MediaFileViewModel, successResponse} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {ServerResponse} from "@nextjs-shared/shared";
import type {UserModel} from "@nextjs-shared/shared";
import type {LoginResponseOptionsModels} from "@/models/user/userModels";
import {getTranslations} from "@/app/i18n/server_translation";
import {PermissionModel} from "@nextjs-shared/shared";
import {NextRequest} from "next/server";
import JWTUtils from "@/custom_utils/jwtUtils";
import SystemQueries from "@/db/queries/SystemQueries";
import UserQueries, {UserWithRelations} from "@/db/queries/UserQueries";
import {
    getPersonalInformation,
    PersonalInformationResponseModel
} from "@/models/user/userProfileModels";
import MediaQueries, {MediaWithRelations} from "@/db/queries/MediaQueries";
import {defaultLng} from "@/config/localizationConfig";
import {CookieResponseOptions} from "@/models/core/cookieResponseOptionsModels";
import UserRoleQueries from "@/db/queries/UserRoleQueries";
import {getUserPersonalName} from "@/custom_utils/dbUtils";

interface TokenData {
    token: string;
    refreshToken?: string;
}

/** Generate user tokens */
export async function generateTokens(userId: string, rememberMe: boolean = false, existingRefreshToken?: string): Promise<TokenData> {

    if (!JWT_SECRET) throw new Error('JWT_SECRET is not defined in environment.');
    if (!JWT_ALGORITHM) throw new Error('JWT_ALGORITHM is not defined in environment.');

    const tokenPayload = {
        userId: userId,
    };

    const secret = new TextEncoder().encode(JWT_SECRET);
    const alg = JWT_ALGORITHM;

    //const token = jwt.sign(tokenPayload, tokenSecret, tokenOptions);
    const token = await new jose.SignJWT(tokenPayload)
        .setProtectedHeader({alg})
        .setIssuedAt()
        .setIssuer(BASE_URL)
        .setAudience(BASE_URL)
        .setExpirationTime(`${JWT_ACCESS_TOKEN_EXPIRATION_TIME_HOURS.toString()}h`)
        .sign(secret);

    let refreshToken: string = existingRefreshToken ?? "";

    if (rememberMe) {

        const refreshTokenPayload = {
            userId: userId,
        };

        refreshToken = await new jose.SignJWT(refreshTokenPayload)
            .setProtectedHeader({alg})
            .setIssuedAt()
            .setIssuer(BASE_URL)
            .setAudience(BASE_URL)
            .setExpirationTime(`${JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS.toString()}d`)
            .sign(secret);

        const refreshTokenExpiry = new Date();
        refreshTokenExpiry.setDate(refreshTokenExpiry.getDate() + JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS);

        await withPrisma(() => {
            return prisma?.userSessions.create({
                data: {
                    userId: userId,
                    refreshToken: refreshToken,
                    expiryDate: refreshTokenExpiry,
                }
            }) || Promise.resolve(null);
        });

    }

    return {
        token,
        refreshToken,
    };
}

/** Generate cookie response */
export function generateCookieResponse(
    {
        token,
        refreshToken,
        status = 200,
        user
    }: CookieResponseOptions): ServerResponse {

    const response = new ServerResponse(
        successResponse({
            data: {
                token,
                user
            },
        }), status);

    response.cookies.set({
        secure: process.env.NODE_ENV === "production",
        name: JWT_NAME,
        value: token,
        httpOnly: false,
        maxAge: JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS * 24 * 60 * 60,
        path: "/",
    });

    if (refreshToken) {
        response.cookies.set({
            secure: process.env.NODE_ENV === "production",
            name: JWT_PASSWORD_NAME,
            value: refreshToken,
            httpOnly: true,
            maxAge: JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS * 24 * 60 * 60,
            path: "/",
        });
    } else {
        response.cookies.delete(JWT_PASSWORD_NAME);
    }

    return response;
}

export async function loginResponse({user, rememberMe}: LoginResponseOptionsModels): Promise<ServerResponse | null> {
    if (!user?.id) {
        return null;
    }
    const {
        token,
        refreshToken
    } = await generateTokens(user.id, rememberMe);
    const {t} = await getTranslations();

    const userModel: UserModel | null = await getUserDataForClient(user.id);

    if (userModel) {

        return generateCookieResponse({
            token,
            refreshToken,
            user: userModel
        });

    }

    return new ServerResponse(
        errorResponse({
            title: t("serverError"),
            message: t("serverErrorMessage", {"errorCode": ErrorCodes.DX10003})
        }), 400);

}

export async function getUserModel(userId: string): Promise<UserWithRelations | null> {
    return await new UserQueries().getUserById(userId);
}

export async function getUserFromRequest(req: NextRequest): Promise<UserModel | null> {
    const token = req.headers.get("Authorization");
    if (token) {
        const userId = await JWTUtils.getFieldFromPayload(token, "userId");
        if (userId) {
            return await getUserDataForClient(userId)
        }
    }
    return null;
}

export async function getUserDataForClient(userId: string, iso3Locale?: string): Promise<UserModel | null> {
    const userModelPromise = getUserModel(userId);
    const inMaintenanceModePromise = new SystemQueries().isInMaintenanceMode();
    const isSuperAdminPromise = new UserQueries().isSuperAdmin(userId);
    const currentRolePromise = new UserRoleQueries().getCurrentRole(userId);
    const userProfileImagePromise = new MediaQueries().findMediaByTag(userId, "personalPhoto");

    // Await all started promises in parallel
    const [
        userModel,
        inMaintenanceMode,
        isSuperAdmin,
        currentRole,
        userProfileImage
    ] = await Promise.all([
        userModelPromise,
        inMaintenanceModePromise,
        isSuperAdminPromise,
        currentRolePromise,
        userProfileImagePromise
    ]);

    const mediaQueries = new MediaQueries();

    const userProfilePhoto: MediaFileViewModel[] = [];
    userProfileImage?.forEach((media: MediaWithRelations) => {
        userProfilePhoto.push(mediaQueries.generateMediaFileViewModel(media))
    });

    if (userModel) {

        const effectivePermissions: PermissionModel[] = await getUserPermissions(userModel);

        const user: UserModel = {
            id: userModel.id,
            personalPhoto: userProfilePhoto,
            firstName: userModel.userProfile?.firstName as MultiLangValue ?? {},
            secondName: userModel.userProfile?.secondName as MultiLangValue ?? {},
            thirdName: userModel.userProfile?.thirdName as MultiLangValue ?? {},
            lastName: userModel.userProfile?.lastName as MultiLangValue ?? {},
            fullName: getUserPersonalName({
                userProfile: userModel.userProfile,
                iso3Locale: iso3Locale ?? defaultLng,
                parts: 4
            }) ?? "-",
            birthdate: userModel.userProfile?.birthdate,
            email: userModel.userEmails && userModel.userEmails[0] ? userModel.userEmails[0].email : "",
            mobileNumber: userModel.userMobiles && userModel.userMobiles[0] ? userModel.userMobiles[0].mobileNumber : "",
            whatsappNumber: userModel.userWhatsApps && userModel.userWhatsApps[0] ? userModel.userWhatsApps[0].mobileNumber : "",
            permissions: effectivePermissions,
            userSettingModel: {},
            systemPreferences: {
                systemUnderMaintenance: inMaintenanceMode
            },
            completeProfile: {
                isVerify: false,
                personalData: false,
                residenceInfo: false,
                legalDocs: false,
                completePercent: 0
            },
            properties: {
                needVerify: currentRole?.roleKey === "unverified",
                isSuperAdmin: isSuperAdmin
            }
        }

        const personalInformation: PersonalInformationResponseModel = getPersonalInformation(user);

        const completedProfileImage: boolean = (userProfileImage ? (userProfileImage?.length > 0) : false);
        const completedFirstName: boolean = (personalInformation.firstName ?? "").length > 0;
        const completedSecondName: boolean = (personalInformation.secondName ?? "").length > 0;
        const completedThirdName: boolean = (personalInformation.thirdName ?? "").length > 0;
        const completedLastName: boolean = (personalInformation.lastName ?? "").length > 0;
        const completedEmail: boolean = (personalInformation.email ?? "").length > 0;
        const completedBirthdate: boolean = (personalInformation.birthdate?.toString() ?? "").length > 0;
        const completedMobileNumber: boolean = (personalInformation.mobileNumber ?? "").length > 0;
        const completedWhatsappNumber: boolean = (personalInformation.whatsappNumber ?? "").length > 0;

        let completePercent = 0;
        if (completedProfileImage) {
            completePercent += 10;
        }
        if (completedFirstName) {
            completePercent += 10;
        }
        if (completedSecondName) {
            completePercent += 10;
        }
        if (completedThirdName) {
            completePercent += 10;
        }
        if (completedLastName) {
            completePercent += 10;
        }
        if (completedEmail) {
            completePercent += 10;
        }
        if (completedBirthdate) {
            completePercent += 10;
        }
        if (completedMobileNumber) {
            completePercent += 5;
        }
        if (completedWhatsappNumber) {
            completePercent += 5;
        }

        user.completeProfile.completePercent = completePercent;

        if (currentRole?.roleKey === "unverified") {
            // check if user has complete profile
            if (
                completedProfileImage &&
                completedFirstName &&
                completedSecondName &&
                completedThirdName &&
                completedLastName &&
                completedEmail &&
                completedBirthdate &&
                completedMobileNumber &&
                completedWhatsappNumber
            ) {
                user.completeProfile.personalData = true;
            }

        } else {
            user.completeProfile.isVerify = true;
            user.completeProfile.personalData = true;
            user.completeProfile.legalDocs = true;
            user.completeProfile.residenceInfo = true;
        }

        // toDo: handle is verify

        return user;
    }
    return null;

}

export async function getUserPermissions(user: UserWithRelations): Promise<PermissionModel[]> {

    const getAllPermissions = async (): Promise<PermissionModel[]> => {
        const permissions = await prisma?.permission.findMany();
        return permissions?.map(p => ({
            id: p.id,
            permissionKey: p.permissionKey,
            name: p.name,
            forAllRoles: p.forAllRoles ?? false,
            justForAdmin: p.justForAdmin ?? false
        })) ?? [];
    };

    // Extract permissions directly associated with the user
    const directPermissions: PermissionModel[] = user.userPermissions
        ?.filter((permRel) => permRel.throughDate === null)
        .map((permRel) => ({
            id: permRel.permission.id,
            permissionKey: permRel.permission.permissionKey,
            name: permRel.permission.name,
            forAllRoles: permRel.permission.forAllRoles ?? false,
            justForAdmin: permRel.permission.justForAdmin ?? false
        })) || [];

    // Extract permissions associated with user's roles
    const rolePermissions: PermissionModel[] = [];

    const rolePromises = user.userRole?.filter((role) => role.throughDate === null).map(async (roleRel) => {

        if (roleRel.role.hasAllPermissions) {

            const allPerms = await getAllPermissions();
            rolePermissions.push(...allPerms);
        } else {
            const permissions = roleRel.role.permissions;
            if (permissions) {
                for (const permRel of permissions) {
                    const permission = await prisma?.permission.findUnique({
                        where: {id: permRel.permissionId}
                    });

                    if (permission) {
                        rolePermissions.push({
                            id: permission.id,
                            permissionKey: permission.permissionKey,
                            name: permission.name,
                            forAllRoles: permission.forAllRoles ?? false,
                            justForAdmin: permission.justForAdmin ?? false
                        });
                    }
                }
            }
        }
    });

    if (rolePromises) {
        await Promise.all(rolePromises);
    }

    // Merge, de-duplicate, and filter out blacklisted permissions

    const allPermissions = Array.from(new Set([...directPermissions, ...rolePermissions].map(p => p.id)))
        .map(id => {
            return [...directPermissions, ...rolePermissions].find(p => p.id === id)
        })
        .filter(p => p !== undefined) as PermissionModel[];

    const blacklistedPermissionsIds: string[] = user.blacklistedPermissions?.map((bp) => bp.permissionId) || [];

    return allPermissions.filter(p => !blacklistedPermissionsIds.includes(p.id));
}

export function getPossibleMobileNumbers(value: string): string[] {
    const possibleNumbers: string[] = [];
    if (value.startsWith('+972')) {
        possibleNumbers.push(value);
        possibleNumbers.push(value.replace('+972', '+970'));
    } else if (value.startsWith('+970')) {
        possibleNumbers.push(value);
        possibleNumbers.push(value.replace('+970', '+972'));
    } else {
        possibleNumbers.push(value);
    }
    return possibleNumbers;
}
