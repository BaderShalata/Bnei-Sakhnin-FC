"use client";
import React, {Dispatch, SetStateAction} from "react";
import {clientValidationSchema} from "@/custom_validations/auth/signInFormValidation.client";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useUserStore} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import type {
    FieldErrors, UseFormRegister, UseFormTrigger, } from "react-hook-form";
import type {SignInRequestModel} from "@/models/core/authenticationModelsLocal";
import {SignInResponseModels} from "@/models/core/authenticationModelsLocal";
import {User} from "@nextjs-shared/shared";
type ReturnShape = {
    register: UseFormRegister<SignInRequestModel>;
    errors: FieldErrors<SignInRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SignInRequestModel>;
    requiredFields: (keyof SignInRequestModel)[];
    bodyData: SignInRequestModel;
};

export const useSignInForm = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel,
    bodyData: SignInRequestModel,
    closeModalWithData: (value: SignInResponseModels | undefined) => void
): ReturnShape => {

    const {setUser} = useUserStore();
    const {closeModal} = useModalStore();

    const onSuccess = async (
        data: ServerSuccessModel<SignInResponseModels>
    ): Promise<void> => {
        if (data.success?.data?.user) {
            setUser(new User(data.success.data.user));
            // refresh to rehydrate app state with the new session/user
            if (typeof window !== "undefined") {
                window.location.reload();
            }
        }

        if (props.modalId) {
            closeModal(props.modalId);
        }

        closeModalWithData?.(data.success.data);

        // const user = data.success?.data?.user;

    };

    const onError = async (): Promise<void> => {
        // optionally log/handle
    };

    const formProps: UseFormHandlerProps<
        SignInRequestModel,
        SignInResponseModels
    > = {
        setInProgress,
        path: "/api/auth/sign-in",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} = useFormHandler<SignInRequestModel, SignInResponseModels>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

