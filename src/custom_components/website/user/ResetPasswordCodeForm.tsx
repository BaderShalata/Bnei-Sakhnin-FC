"use client";
import React, {forwardRef} from "react";
import {CInput, type FormPropsModel, type FormRefModel} from "@nextjs-shared/shared";
import {useModalForm} from "@/custom_hooks/formHooks/useModalForm";
import {useTranslation} from "@/app/i18n/client_translation";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import type {RequestResetPasswordSuccessResponseModel, ResetPasswordCodeSuccessResponseModel} from "@nextjs-shared/shared";
import type {ResetPasswordCodeRequestModel} from "@/models/user/userModels";
import {useSaveResetPasswordCodeServices} from "@/custom_services/auth/saveResetPasswordCodeServices";

type Props = FormPropsModel<
    RequestResetPasswordSuccessResponseModel,
    ResetPasswordCodeSuccessResponseModel
>;

const ResetPasswordCodeForm = forwardRef<FormRefModel, Props>((props, ref) => {
    const emptyState: ResetPasswordCodeRequestModel = {
        ref: props.data?.ref ?? "",
        resetCode: "",
    };

    const {currentLng} = useTranslation();
    const {state: bodyData, handleInputChange} =
        useFormInput<ResetPasswordCodeRequestModel>(emptyState, currentLng);

    const closeWithData =
        props.closeModalWithData ??
        ((value: ResetPasswordCodeSuccessResponseModel) => {
            void value;
        });

    const {t, errors, inProgress, requiredFields, onSubmit} =
        useModalForm<
            ResetPasswordCodeRequestModel,
            RequestResetPasswordSuccessResponseModel,
            ResetPasswordCodeSuccessResponseModel
        >({
            ref,
            props,
            bodyData,
            closeModalWithData: closeWithData,
            useFormFunction: useSaveResetPasswordCodeServices
        });

    return (
        <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
            <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                <div className="text-center text-lg text-green-600 dark:text-green-200">
                    {t("weHaveSentCodeToYourEmail")}
                </div>

                <CInput
                    alwaysLTR
                    type="text"
                    {...{name: "resetCode", id: "resetCode"}}
                    tipText={t("resetCodeToolTip")}
                    placeholder={t("resetCodePlaceholder")}
                    label={t("resetCode")}
                    error={errors?.resetCode}
                    disabled={inProgress}
                    onChange={handleInputChange}
                    isRequired={requiredFields.some((f: unknown) => f === "resetCode")}
                />
            </form>
        </div>
    );
});

ResetPasswordCodeForm.displayName = "ResetPasswordCodeForm";
export default ResetPasswordCodeForm;
