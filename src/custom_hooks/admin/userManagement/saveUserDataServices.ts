import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SaveUserRequestModel,
    UserListInTableModel,
    ManageUserData,
} from "@/custom_models/admin/usersManagement/userManagmentModels";
import {clientValidationSchema} from "@/custom_validations/admin/usersManagement/saveUserValidation.client";

type ReturnShape = {
    register: UseFormRegister<SaveUserRequestModel>;
    errors: FieldErrors<SaveUserRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveUserRequestModel>;
    requiredFields: (keyof SaveUserRequestModel)[];
    bodyData: SaveUserRequestModel;
};

export const useSaveUserDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManageUserData, UserListInTableModel>,
    bodyData: SaveUserRequestModel,
    closeModalWithData: (value: UserListInTableModel) => void
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<UserListInTableModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);
        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<SaveUserRequestModel, UserListInTableModel> = {
        setInProgress,
        path: "/api/admin/users-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveUserRequestModel, UserListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

