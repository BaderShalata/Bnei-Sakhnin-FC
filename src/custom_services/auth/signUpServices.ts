import {clientValidationSchema} from "@/custom_validations/auth/signUpFormValidation.client";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {Dispatch, SetStateAction} from "react";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useUserStore} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {useRouter} from "next/navigation";
import {pathBase} from "@/custom_utils/urlUtils";
import {useTranslation} from "@/app/i18n/client_translation";
import {useLoaderStore} from "@nextjs-shared/shared";
import type {SignInResponseModels} from "@/models/core/authenticationModelsLocal";
import {SignUpRequestModels} from "@/models/core/authenticationModelsLocal";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import React from "react";
import {User} from "@nextjs-shared/shared";
type ReturnShape = {
    register: UseFormRegister<SignUpRequestModels>;
    errors: FieldErrors<SignUpRequestModels>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SignUpRequestModels>;
    requiredFields: (keyof SignUpRequestModels)[];
    bodyData: SignUpRequestModels;
};

export const useSignUpForm = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel,
    bodyData: SignUpRequestModels,
    closeModalWithData: (value: SignInResponseModels | undefined) => void
): ReturnShape => {
    const {setUser} = useUserStore();
    const {closeModal} = useModalStore();
    const router = useRouter();
    const {currentLng} = useTranslation();
    const {setLoading} = useLoaderStore();

    const onSuccess = async (
        data: ServerSuccessModel<SignInResponseModels>
    ): Promise<void> => {
        if (data.success?.data?.user) {
            setUser(new User(data.success.data.user));
        }

        if (props.modalId) {
            closeModal(props.modalId);
        }

        closeModalWithData?.(data.success.data);

        // redirect to complete profile
        setLoading(true);
        const redirectPath = pathBase("complete-profile", currentLng);
        if (typeof window !== "undefined") {
            window.location.href = redirectPath;
        } else {
            router.replace(redirectPath);
        }
    };

    const onError = async (): Promise<void> => {
        // optionally handle/log error
    };

    const formProps: UseFormHandlerProps<SignUpRequestModels, SignInResponseModels> = {
        setInProgress,
        path: "/api/user/sign-up",
        validationSchema: clientValidationSchema, // yup.ObjectSchema<SignUpRequestModels>
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SignUpRequestModels, SignInResponseModels>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

