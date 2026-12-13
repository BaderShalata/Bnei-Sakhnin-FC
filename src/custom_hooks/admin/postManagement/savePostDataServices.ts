import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SavePostRequestModel,
    PostListInTableModel,
    ManagePostData,
} from "@/custom_models/admin/post/postModels";
import {clientValidationSchema} from "@/custom_validations/admin/postManagement/savePostValidation.client";

type ReturnShape = {
    register: UseFormRegister<SavePostRequestModel>;
    errors: FieldErrors<SavePostRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SavePostRequestModel>;
    requiredFields: (keyof SavePostRequestModel)[];
    bodyData: SavePostRequestModel;
};

export const useSavePostDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManagePostData, PostListInTableModel>,
    bodyData: SavePostRequestModel,
    closeModalWithData: (value: PostListInTableModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<PostListInTableModel>,
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);

        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
        // optional logging
    };

    const formProps: UseFormHandlerProps<SavePostRequestModel, PostListInTableModel> = {
        setInProgress,
        path: "/api/admin/post-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SavePostRequestModel, PostListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

