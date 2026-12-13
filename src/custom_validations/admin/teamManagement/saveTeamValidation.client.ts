import yup from "@/custom_validations/schema/client/yupConfig";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";
import type {ObjectSchema} from "yup";
import type {SaveTeamRequestModel} from "@/custom_models/admin/team/teamModels";

const hexColor = () =>
    yup.string()
        .transform((v, o) => (o === "" || o === null ? null : v))
        .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/, "hexColorInvalid")
        .nullable()
        .optional();

export const clientValidationSchema = yup.object({
    teamId: yup.string().transform((v, o) => (o === "" || o === null ? undefined : v)).validUuid().optional(),

    name: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255}),
    fullName: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255, isNullable: true}),
    sponsorName: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255, isNullable: true}),
    coachName: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255, isNullable: true}),

    primaryColor: hexColor(),
    secondaryColor: hexColor(),
    goalieColor: hexColor(),
    playerColor: hexColor(),

    logoMediaId: yup.string().transform((v, o) => (o === "" || o === null ? undefined : v)).validUuid().optional(),
    logoUrl: yup.string().transform((v, o) => (o === "" ? null : v)).url().nullable().optional(),
    coverImgUrl: yup.string().transform((v, o) => (o === "" ? null : v)).url().nullable().optional(),

    homeStadiumId: yup.string().transform((v, o) => (o === "" || o === null ? undefined : v)).validUuid().optional(),
    currentLeagueId: yup.string().transform((v, o) => (o === "" || o === null ? undefined : v)).validUuid().optional(),

    externalNumericId: yup
        .number()
        .transform((_v, o) => {
            if (o === "" || o === null) return null;
            const n = Number(o);
            return Number.isFinite(n) ? n : null;
        })
        .integer()
        .min(0)
        .nullable()
        .optional(),

    mongoObjectId: yup
        .string()
        .transform((v, o) => (o === "" || o === null ? null : v))
        .matches(/^[a-fA-F0-9]{24}$/, "mongoObjectIdInvalid")
        .nullable()
        .optional(),

    optaId: yup.string().transform((v, o) => (o === "" || o === null ? null : v)).maxLength(255).nullable().optional(),
}).required().defined() as ObjectSchema<SaveTeamRequestModel>;
