import {clientValidationSchema} from "@/custom_validations/auth/saveRequestResetPasswordValidation.client";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {Dispatch, SetStateAction} from "react";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {useResetPasswordCodeFormModal} from "@/custom_hooks/auth/useResetPasswordFormModal";
import type {RequestResetPasswordRequestModel, RequestResetPasswordSuccessResponseModel, LoadFormRequestResetPasswordRequestModel} from "@nextjs-shared/shared";
import {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import React from "react";

type ReturnShape = {
    register: UseFormRegister<RequestResetPasswordRequestModel>;
    errors: FieldErrors<RequestResetPasswordRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<RequestResetPasswordRequestModel>;
    requiredFields: (keyof RequestResetPasswordRequestModel)[];
    bodyData: RequestResetPasswordRequestModel;
};

export const useSaveRequestResetPasswordServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<LoadFormRequestResetPasswordRequestModel, RequestResetPasswordSuccessResponseModel>,
    bodyData: RequestResetPasswordRequestModel,
    closeModalWithData: (value: RequestResetPasswordSuccessResponseModel) => void
): ReturnShape => {
    const {closeModal} = useModalStore();
    const {openModal: openResetPasswordCodeFormModal} = useResetPasswordCodeFormModal();

    const onSuccess = async (
        res: ServerSuccessModel<RequestResetPasswordSuccessResponseModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);

        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
            const ref = item.ref;
            if (ref) {
                await openResetPasswordCodeFormModal({ref});
            }
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<
        RequestResetPasswordRequestModel,
        RequestResetPasswordSuccessResponseModel
    > = {
        setInProgress,
        path: "api/user/reset-password/save-request",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<RequestResetPasswordRequestModel, RequestResetPasswordSuccessResponseModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

