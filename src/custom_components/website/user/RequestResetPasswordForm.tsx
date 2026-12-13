"use client";
import React, {forwardRef} from "react";
import {CInput, FormPropsModel, FormRefModel} from "@nextjs-shared/shared";
import {useModalForm} from "@/custom_hooks/formHooks/useModalForm";
import {useTranslation} from "@/app/i18n/client_translation";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import type {LoadFormRequestResetPasswordRequestModel, RequestResetPasswordRequestModel, RequestResetPasswordSuccessResponseModel} from "@nextjs-shared/shared";
import {useSaveRequestResetPasswordServices} from "@/custom_services/auth/saveRequestResetPasswordServices";

type Props = FormPropsModel<LoadFormRequestResetPasswordRequestModel, RequestResetPasswordSuccessResponseModel>;

const RequestResetPasswordForm = forwardRef<FormRefModel, Props>((props, ref) => {

    const {closeModalWithData} = props;
    const emptyState: RequestResetPasswordRequestModel = {
        username: props.data?.username || "",
    };

    const {currentLng} = useTranslation();
    const {
        state: bodyData,
        handleInputChange,
    } = useFormInput<RequestResetPasswordRequestModel>(emptyState, currentLng);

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
        useFormFunction: useSaveRequestResetPasswordServices
    });

        return (
            <>
                <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                    <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                        <div>
                            <CInput
                                initValue={bodyData.username}
                                alwaysLTR={true}
                                type="text"
                                name="username"
                                id="username"
                                tipText={t('usernameToolTip', {exampleNumber: "\u202A+972547123456\u202C"})}
                                placeholder={t("yourUsername")}
                                label={t("username")}
                                error={errors.username}
                                disabled={inProgress}
                                onChange={handleInputChange}
                                isRequired={requiredFields.some((field: unknown) => field === "username")}
                            />
                        </div>
                    </form>
                </div>
            </>

        );

});

RequestResetPasswordForm.displayName = "RequestResetPasswordForm";

export default RequestResetPasswordForm;
