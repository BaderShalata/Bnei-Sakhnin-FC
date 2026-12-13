"use client";
import "../redesign/signup.css";

import React, {forwardRef, JSX} from "react";
import {CInput, FormPropsModel, FormRefModel, Checkbox} from "@nextjs-shared/shared";
import {useModalForm} from "@/custom_hooks/formHooks/useModalForm";
import {useSignUpModal} from "@/custom_hooks/auth/useSignUpModal";
import {useModalStore} from "@nextjs-shared/shared";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import {useTranslation} from "@/app/i18n/client_translation";
import {useSignInForm} from "@/custom_services/auth/signInServices";
import type {SignInRequestModel} from "@nextjs-shared/shared";
import {useRequestResetPasswordModal} from "@/custom_hooks/auth/useRequestResetPasswordModal";
import {MOBILE_EXAMPLE} from "@/config/appConfig";

const SignInForm = forwardRef<FormRefModel, FormPropsModel>((props, ref): JSX.Element => {

    const {closeModalWithData} = props;
    const emptyState: SignInRequestModel = {
        username: "",
        password: ""
    };
    const {currentLng} = useTranslation();
    const {state: bodyData, handleInputChange} = useFormInput<SignInRequestModel>(emptyState, currentLng);
    const {
        t,
        inProgress,
        register,
        errors,
        onSubmit,
        requiredFields
    } = useModalForm({
        ref,
        props,
        bodyData,
        closeModalWithData,
        useFormFunction: useSignInForm
    });
    const {openModal: openSignUpModal} = useSignUpModal();
    const {openModal: openRequestResetPasswordModal} = useRequestResetPasswordModal();
    const {closeModal} = useModalStore();

    function openSignUpModalAndCloseSignIn() {if(props.modalId)closeModal(props.modalId);openSignUpModal();}

    function openRequestResetPasswordModalAndCloseSignIn() {
        openRequestResetPasswordModal({
            username: bodyData.username
        }).then(() => {
        });
        if (props.modalId) {
            closeModal(props.modalId);
        }
    }

    return (
        <>
            <div className="su-form">
                <div>
                    <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>

                        <CInput
                            alwaysLTR={true}
                            type="text"
                            name="username"
                            id="username"
                            tipText={t("usernameToolTip", {exampleNumber: `\u202A${MOBILE_EXAMPLE}\u202C`})}
                            placeholder={t("yourUsername")}
                            label={t("username")}
                            error={errors.username}
                            disabled={inProgress}
                            onChange={handleInputChange}
                            isRequired={requiredFields.some((field: unknown) => field === "username")}
                        />

                        <CInput
                            alwaysLTR={true}
                            type="password"
                            name="password"
                            id="password"
                            tipText={t("passwordToolTip")}
                            placeholder="••••••••"
                            label={t("password")}
                            error={errors.password}
                            disabled={inProgress}
                            onChange={handleInputChange}
                            isRequired={requiredFields.some((field: unknown) => field === "password")}
                        />

                        <div>
                            <button
                                tabIndex={-1}
                                onClick={openRequestResetPasswordModalAndCloseSignIn}
                                className="text-xs font-medium text-gray-800 hover:underline dark:text-gray-100">
                                {t("forgotPassword")}
                            </button>
                        </div>

                        <Checkbox
                            t={t}
                            {...register("rememberMe")}
                            id="rememberMe"
                            disabled={inProgress}
                            label={t("rememberMe")}
                            tipText={t("rememberMeToolTip")}
                            error={errors.rememberMe}
                            onChange={handleInputChange}
                        />

                    </form>
                </div>

                <div className="su-legal"><button type="button" onClick={openSignUpModalAndCloseSignIn}>{t('donNotHaveAnAccountYet')} — {t('signUp')}</button></div>
            </div>
        </>
    );
});

SignInForm.displayName = "SignInForm";

export default SignInForm;
