import type {FieldValues} from "react-hook-form";
import type {User as PrismaUser} from "@/generated/prisma/client";
import type {
    LoginResponseOptionsModelsBase,
    ResetPasswordCodeRequestModelBase
} from "@nextjs-shared/shared";

export type LoginResponseOptionsModels = LoginResponseOptionsModelsBase<PrismaUser>;

export type ResetPasswordCodeRequestModel = ResetPasswordCodeRequestModelBase & FieldValues;
