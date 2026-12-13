import {clientValidationSchema} from "@/custom_validations/auth/saveChangePasswordValidation.client";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {Dispatch, SetStateAction} from "react";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {ChangePasswordCodeRequestModel, ResetPasswordCodeSuccessResponseModel} from "@nextjs-shared/shared";
import {useSuccessMessageModalActions} from "@/custom_components/Modal/successMessageModalActions";
import {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import React from "react";

type ReturnShape = {
    register: UseFormRegister<ChangePasswordCodeRequestModel>;
    errors: FieldErrors<ChangePasswordCodeRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<ChangePasswordCodeRequestModel>;
    requiredFields: (keyof ChangePasswordCodeRequestModel)[];
    bodyData: ChangePasswordCodeRequestModel;
};

export const useSaveChangePasswordServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ResetPasswordCodeSuccessResponseModel, ResetPasswordCodeSuccessResponseModel>,
    bodyData: ChangePasswordCodeRequestModel,
    closeModalWithData: (value: ResetPasswordCodeSuccessResponseModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();
    const {openSuccessMessageModal} = useSuccessMessageModalActions();

    const onSuccess = async (
        res: ServerSuccessModel<ResetPasswordCodeSuccessResponseModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);

        openSuccessMessageModal({
            title: "Password changed",
            message: "Your password has been updated successfully.",
        });

        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }

        if (typeof window !== "undefined") {
            window.location.reload();
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<
        ChangePasswordCodeRequestModel,
        ResetPasswordCodeSuccessResponseModel
    > = {
        setInProgress,
        path: "api/user/reset-password/change-password",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<ChangePasswordCodeRequestModel, ResetPasswordCodeSuccessResponseModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

