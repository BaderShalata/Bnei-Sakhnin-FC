import {StringSchema} from 'yup';
import yup from "@/custom_validations/schema/server/yupConfig";
import prisma from "@/custom_utils/prisma";
import {isValidPhoneNumber} from "libphonenumber-js/max";
import withPrisma from "@/custom_utils/prismaUtil";
import {getPossibleMobileNumbers} from "@/custom_services/user/userServices";

declare module 'yup' {
    interface StringSchema {
        emailNotExists(userId?: string): StringSchema;
        mobileNumberNotExists(userId?: string): StringSchema;
        usernameMustExists(): StringSchema;
    }
}

StringSchema.prototype.usernameMustExists = function () {
    return this.test('usernameMustExists',  async function (value) {
        const t = this.options.context?.t ?? ((x: string) => x);
        if (yup.string().email().isValidSync(value)) {
            const existingEmail = await withPrisma(() => {
                return prisma?.userEmails.findFirst({
                    where: {
                        email: value,
                        throughDate: null
                    }
                }) || Promise.resolve(null);
            });

            if(existingEmail){
                return true;
            }
        }else if(isValidPhoneNumber(value)){

            const existingMobile = await withPrisma(() => {
                const possibleNumbers = getPossibleMobileNumbers(value);
                return prisma?.userMobiles.findFirst({
                    where: {
                        mobileNumber: {
                            in: possibleNumbers
                        },
                        throughDate: null
                    }
                }) || Promise.resolve(null);
            });

            if(existingMobile){
                return true;
            }
        }

        return this.createError({
            path: this.path,
            message: t("validationUsernameMustExists", {
                "username": `\u202A${value}\u202C`
            }),
        });

    });
};

StringSchema.prototype.emailNotExists = function (userId?: string) {
    return this.test('emailNotExists', async function (value) {
        const t = this.options.context?.t ?? ((x: string) => x);

        // Check if the email is already in use
        const existingEmail = await withPrisma(() => {
            return prisma?.userEmails.findFirst({
                where: {
                    email: value,
                    throughDate: null
                }
            }) || Promise.resolve(null);
        });

        // If an existing email was found, and it does not belong to the given userId, consider it an error.
        if (existingEmail && (!userId || existingEmail.userId !== userId)) {
            return this.createError({
                path: this.path,
                message: t("validationEmailInUse", {
                    "emailAddress": value
                }),
            });
        }

        return true;
    });
};


StringSchema.prototype.mobileNumberNotExists = function (userId?: string) {
    return this.test('mobileNumberNotExists', async function (value) {
        const t = this.options.context?.t ?? ((x: string) => x);

        // Handle both +972 and +970 prefixes
        const possibleNumbers = getPossibleMobileNumbers(value);

        // Check if any of the mobile numbers is already in use
        const existingMobileNumber = await withPrisma(() => {
            return prisma?.userMobiles.findFirst({
                where: {
                    mobileNumber: {
                        in: possibleNumbers
                    },
                    throughDate: null
                }
            }) || Promise.resolve(null);
        });

        if (existingMobileNumber && (!userId || existingMobileNumber.userId !== userId)) {
            return this.createError({
                path: this.path,
                message: t("validationMobileNumberInUse", {
                    "mobileNumber": `\u202A${value}\u202C`
                }),
            });
        }

        return true;

    });
};
