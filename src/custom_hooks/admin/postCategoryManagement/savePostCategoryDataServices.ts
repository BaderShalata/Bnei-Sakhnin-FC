import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SavePostCategoryRequestModel,
    PostCategoryListInTableModel,
    ManagePostCategoryData,
} from "@/custom_models/admin/postCategory/postCategoryModels";
import {
    clientValidationSchema
} from "@/custom_validations/admin/postCategoryManagement/savePostCategoryValidation.client";

type ReturnShape = {
    register: UseFormRegister<SavePostCategoryRequestModel>;
    errors: FieldErrors<SavePostCategoryRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SavePostCategoryRequestModel>;
    requiredFields: (keyof SavePostCategoryRequestModel)[];
    bodyData: SavePostCategoryRequestModel;
};

export const useSavePostCategoryDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManagePostCategoryData, PostCategoryListInTableModel>,
    bodyData: SavePostCategoryRequestModel,
    closeModalWithData: (value: PostCategoryListInTableModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<PostCategoryListInTableModel>,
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

    const formProps: UseFormHandlerProps<
        SavePostCategoryRequestModel,
        PostCategoryListInTableModel
    > = {
        setInProgress,
        path: "/api/admin/post-category-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SavePostCategoryRequestModel, PostCategoryListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

