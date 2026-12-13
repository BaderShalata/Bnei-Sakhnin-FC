import {clientValidationSchema} from "@/custom_validations/auth/saveResetPasswordCodeValidation.client";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {Dispatch, SetStateAction} from "react";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {ResetPasswordCodeSuccessResponseModel, RequestResetPasswordSuccessResponseModel} from "@nextjs-shared/shared";
import type {ResetPasswordCodeRequestModel} from "@/models/user/userModels";
import {useChangePasswordFormModal} from "@/custom_hooks/auth/useChangePasswordFormModal";
import {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import React from "react";

type ReturnShape = {
    register: UseFormRegister<ResetPasswordCodeRequestModel>;
    errors: FieldErrors<ResetPasswordCodeRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<ResetPasswordCodeRequestModel>;
    requiredFields: (keyof ResetPasswordCodeRequestModel)[];
    bodyData: ResetPasswordCodeRequestModel;
};

export const useSaveResetPasswordCodeServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<RequestResetPasswordSuccessResponseModel, ResetPasswordCodeSuccessResponseModel>,
    bodyData: ResetPasswordCodeRequestModel,
    closeModalWithData: (value: ResetPasswordCodeSuccessResponseModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();
    const {openModal: openChangePasswordCodeFormModal} = useChangePasswordFormModal();

    const onSuccess = async (
        res: ServerSuccessModel<ResetPasswordCodeSuccessResponseModel>
    ): Promise<void> => {
        if (props.modalId) {
            closeModal(props.modalId);
        }

        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);

            if (item.ref) {
                await openChangePasswordCodeFormModal({
                    ref: item.ref,
                    name: item.name,
                });
            }
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<
        ResetPasswordCodeRequestModel,
        ResetPasswordCodeSuccessResponseModel
    > = {
        setInProgress,
        path: "api/user/reset-password/check-code",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<ResetPasswordCodeRequestModel, ResetPasswordCodeSuccessResponseModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

