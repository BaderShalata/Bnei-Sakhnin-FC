"use client";
import React from "react";
import {Dispatch, SetStateAction} from "react";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {useModalStore} from "@nextjs-shared/shared";
import {useSuccessMessageModalActions} from "@/custom_components/Modal/successMessageModalActions";
import {useTranslation} from "@/app/i18n/client_translation";

import {RegularFormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";

import {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {clientValidationSchema} from "@/custom_validations/contact/contactUsValidation.client";
import {ContactUsModel, ContactUsResponseModel} from "@/custom_models/website/contactUsModels";

type ReturnShape = {
    register: UseFormRegister<ContactUsModel>;
    errors: FieldErrors<ContactUsModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<ContactUsModel>;
    requiredFields: (keyof ContactUsModel)[];
    bodyData: ContactUsModel;
};

export const useSaveContactUsServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: RegularFormPropsModel,
    bodyData: ContactUsModel
): ReturnShape => {
    const {t} = useTranslation();
    const {closeModal} = useModalStore();
    const {openSuccessMessageModal} = useSuccessMessageModalActions();

    // Will be set after useFormHandler is created and used inside onSuccess
    let resetFormStateRef: (() => void) | null = null;

    const onSuccess = async (
        _data: ServerSuccessModel<ContactUsResponseModel>
    ): Promise<void> => {
        // Important: clear RHF errors & isSubmitted BEFORE clearing local values
        resetFormStateRef?.();

        if (props.modalId) closeModal(props.modalId);
        openSuccessMessageModal({
            title: t("submittedSuccessfully"),
            message: t("contactThanksMessage"),
        });

        // Clear local state (values/UI)
        props.onReset?.();
    };

    const onError = async (): Promise<void> => {
        // optionally log
    };

    const formProps: UseFormHandlerProps<ContactUsModel, ContactUsResponseModel> = {
        setInProgress,
        path: "/api/website/contact/submit",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {
        register,
        errors,
        onSubmit,
        trigger,
        requiredFields,
        // new from useFormHandler: clears RHF errors & form flags
        resetFormState,
    } = useFormHandler<ContactUsModel, ContactUsResponseModel>(formProps);

    // assign after hook init (closure-safe)
    resetFormStateRef = resetFormState;

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

