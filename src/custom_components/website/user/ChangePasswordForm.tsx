"use client";
import React, {forwardRef} from "react";
import {CInput, FormPropsModel, FormRefModel} from "@nextjs-shared/shared";
import {useModalForm} from "@/custom_hooks/formHooks/useModalForm";
import {useTranslation} from "@/app/i18n/client_translation";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import type {ChangePasswordCodeRequestModel, ResetPasswordCodeSuccessResponseModel} from "@nextjs-shared/shared";
import {ViewInput} from "@nextjs-shared/shared";
import {useSaveChangePasswordServices} from "@/custom_services/auth/saveChangePasswordServices";

type Props = FormPropsModel<ResetPasswordCodeSuccessResponseModel, ResetPasswordCodeSuccessResponseModel>;

const ChangePasswordForm = forwardRef<FormRefModel, Props>((props, ref) => {

    const {closeModalWithData} = props;
    const emptyState: ChangePasswordCodeRequestModel = {
        ref: props.data?.ref || "",
        password: "",
    };

    const {currentLng} = useTranslation();
    const {
        state: bodyData,
        handleInputChange,
    } = useFormInput<ChangePasswordCodeRequestModel>(emptyState, currentLng);

    const {
        t,
        errors,
        inProgress,
        requiredFields,
        onSubmit,
    } = useModalForm({
        ref,
        props,
        bodyData,
        closeModalWithData,
        useFormFunction: useSaveChangePasswordServices
    });

    return (
        <>
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                    <div>
                        <ViewInput
                            currentLng={currentLng}
                            label={t("personalName")}
                            value={props.data?.name}
                        />
                    </div>
                    <div className="text-center text-lg text-green-600 dark:text-green-200">
                        {t("enterTheNewPassword")}

                    </div>
                    <div>
                        <CInput
                            tipText={""}
                            alwaysLTR={true}
                            type="password"
                            name="password"
                            id="password"
                            placeholder="••••••••"
                            label={t("password")}
                            error={errors.password}
                            disabled={inProgress}
                            onChange={handleInputChange}
                            isRequired={requiredFields.some((field: unknown) => field === "password")}
                        />
                    </div>

                </form>
            </div>
        </>

    );

});

ChangePasswordForm.displayName = "ChangePasswordForm";

export default ChangePasswordForm;
