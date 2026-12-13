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
import {clientValidationSchema} from "@/custom_validations/newsletter/newsletterValidation.client";
import {
    NewsletterSubscribeModel,
    NewsletterSubscribeResponseModel,
} from "@/custom_models/website/newsletterModels";

type ReturnShape = {
    register: UseFormRegister<NewsletterSubscribeModel>;
    errors: FieldErrors<NewsletterSubscribeModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<NewsletterSubscribeModel>;
    requiredFields: (keyof NewsletterSubscribeModel)[];
    bodyData: NewsletterSubscribeModel;
};

export const useSaveNewsletterServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: RegularFormPropsModel,
    bodyData: NewsletterSubscribeModel
): ReturnShape => {
    const {t} = useTranslation();
    const {closeModal} = useModalStore();
    const {openSuccessMessageModal} = useSuccessMessageModalActions();

    let resetFormStateRef: (() => void) | null = null;

    const onSuccess = async (
        _data: ServerSuccessModel<NewsletterSubscribeResponseModel>
    ): Promise<void> => {
        // Clear RHF errors/flags first
        resetFormStateRef?.();

        if (props.modalId) closeModal(props.modalId);
        openSuccessMessageModal({
            title: t("submittedSuccessfully"),
            message: t("newsletterThanksMessage"),
        });

        // Clear local values
        props.onReset?.();
    };

    const onError = async (): Promise<void> => {
        // optional logging
    };

    const formProps: UseFormHandlerProps<NewsletterSubscribeModel, NewsletterSubscribeResponseModel> = {
        setInProgress,
        path: "/api/website/newsletter/submit",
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
        resetFormState,
    } = useFormHandler<NewsletterSubscribeModel, NewsletterSubscribeResponseModel>(formProps);

    resetFormStateRef = resetFormState;

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

