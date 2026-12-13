"use client";
import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {SaveMarkdownImageModel} from "@nextjs-shared/shared";
import type {OpenMarkdownImageModel} from "@nextjs-shared/shared";
import type {InsertMarkdownImageResult} from "@nextjs-shared/shared";
import {clientValidationSchema} from "@/custom_validations/form/markdown/saveMarkdownImageValidation.client";

type ReturnShape = {
    register: UseFormRegister<SaveMarkdownImageModel>;
    errors: FieldErrors<SaveMarkdownImageModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveMarkdownImageModel>;
    requiredFields: (keyof SaveMarkdownImageModel)[];
    bodyData: SaveMarkdownImageModel;
};

export const useSaveMarkdownImageService = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<OpenMarkdownImageModel, InsertMarkdownImageResult>,
    bodyData: SaveMarkdownImageModel,
    closeModalWithData: (value: InsertMarkdownImageResult) => void
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<InsertMarkdownImageResult>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);
        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
        // handle/log if needed
    };

    const formProps: UseFormHandlerProps<SaveMarkdownImageModel, InsertMarkdownImageResult> = {
        setInProgress,
        path: "/api/addons/markdown/image/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveMarkdownImageModel, InsertMarkdownImageResult>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

