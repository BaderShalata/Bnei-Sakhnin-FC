import "../redesign/signup.css";
import Link from "next/link";
import React, {forwardRef} from "react";
import {CInput, FormPropsModel, FormRefModel, Checkbox} from "@nextjs-shared/shared";
import {useModalForm} from "@/custom_hooks/formHooks/useModalForm";
import {useModalStore} from "@nextjs-shared/shared";
import LinkWrapper from "@/custom_components/layout/Buttons/LinkWrapper";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import {useTranslation} from "@/app/i18n/client_translation";
import {useSignUpForm} from "@/custom_services/auth/signUpServices";
import {useSignInModal} from "@/custom_hooks/auth/useSignInModal";
import type {SignUpRequestModels} from "@/models/core/authenticationModelsLocal";

const SignUpForm = forwardRef<FormRefModel, FormPropsModel>((props, ref) => {

    const {closeModalWithData} = props;
    const emptyState: SignUpRequestModels = {
        firstName: "",
        lastName: "",
        email: "",
        mobileNumber: "",
        password: "",
        termsAndConditions: false
    };
    const {currentLng} = useTranslation();
    const {state: bodyData, handleInputChange} = useFormInput<SignUpRequestModels>(emptyState, currentLng);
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
        useFormFunction: useSignUpForm
    });
    const {openModal: openSignInModal} = useSignInModal();
    const {closeModal} = useModalStore();

    function openSignInModalAndCloseSignUp() {
        openSignInModal();
        if (props.modalId) {
            closeModal(props.modalId);
        }
    }

    return (
        <div className="su-form" dir={currentLng==='eng'?'ltr':'rtl'}>
            <div className="su-welcome"><img src="/assets/brand/sakhnin-crest.png" alt=""/><div><strong>{currentLng==='heb'?'מצטרפים למשפחת סכנין':currentLng==='eng'?'Join the Sakhnin family':'انضمّ لعائلة سخنين'}</strong><p>{currentLng==='heb'?'צרו חשבון חדש במועדון':currentLng==='eng'?'Create your club account':'أنشئ حسابك في موقع النادي'}</p></div></div><form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                <div className="flex gap-4">
                    <div className="flex-grow w-1/2">
                        <CInput
                            {...register("firstName")}
                            name="firstName"
                            id="firstName"
                            placeholder={t("yourFirstName")}
                            label={t("firstName")}
                            error={errors.firstName}
                            disabled={inProgress}
                            onChange={handleInputChange}
                            isRequired={requiredFields.some((field: unknown) => field === "firstName")}
                        />
                    </div>
                    <div className="flex-grow w-1/2">
                        <CInput
                            {...register("lastName")}
                            name="lastName"
                            id="lastName"
                            placeholder={t("yourLastName")}
                            label={t("lastName")}
                            error={errors.lastName}
                            disabled={inProgress}
                            onChange={handleInputChange}
                            isRequired={requiredFields.some((field: unknown) => field === "lastName")}
                        />
                    </div>
                </div>
                <div>
                    <CInput
                        {...register("email")}
                        alwaysLTR={true}
                        type="email"
                        name="email"
                        id="email"
                        placeholder={t("yourEmail")}
                        label={t("email")}
                        error={errors.email}
                        disabled={inProgress}
                        onChange={handleInputChange}
                        isRequired={requiredFields.some((field: unknown) => field === "email")}
                    />
                </div>
                <div>
                    <CInput
                        {...register("mobileNumber")}
                        alwaysLTR={true}
                        type="text"
                        name="mobileNumber"
                        id="mobileNumber"
                        placeholder={t("yourMobileNumber")}
                        description={t("mobileNumberDescription", {exampleNumber: "\u202A+972 547 123 456\u202C"})}
                        label={t("mobileNumber")}
                        error={errors.mobileNumber}
                        disabled={inProgress}
                        onChange={handleInputChange}
                        isRequired={requiredFields.some((field: unknown) => field === "mobileNumber")}
                    />
                </div>
                <div>
                    <CInput
                        {...register("password")}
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
                <Checkbox
                    t={t}
                    {...register("termsAndConditions")}
                    id="termsAndConditions"
                    disabled={inProgress}
                    label={`${t("iAcceptThe")} ${t("termsAndConditions")}`}
                    error={errors.termsAndConditions}
                    onChange={handleInputChange}
                    isRequired={requiredFields.some((field: unknown) => field === "termsAndConditions")}
                />
<div className="su-legal"><Link href={`/${currentLng}/terms`} target="_blank">{t("termsAndConditions")} ↗</Link><Link href={`/${currentLng}/privacy`} target="_blank">{currentLng==='heb'?'פרטיות':currentLng==='eng'?'Privacy':'سياسة الخصوصية'} ↗</Link></div>
            </form>

            <div className="text-sm font-light text-gray-500 dark:text-gray-400">
                {t("alreadyRegistered")}
                <LinkWrapper iso3Locale={currentLng} disabled={inProgress} onClick={openSignInModalAndCloseSignUp}>
                    {t("signIn")}
                </LinkWrapper>
            </div>

        </div>

    );
});

SignUpForm.displayName = "SignUpForm";

export default SignUpForm;
