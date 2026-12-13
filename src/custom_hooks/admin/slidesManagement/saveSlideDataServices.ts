import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SaveSlideRequestModel,
    SlideListInTableModel,
    ManageSlideData,
} from "@/custom_models/admin/slider/sliderModels";
import {clientValidationSchema} from "@/custom_validations/admin/slidesManagement/saveSlideValidation.client";

type ReturnShape = {
    register: UseFormRegister<SaveSlideRequestModel>;
    errors: FieldErrors<SaveSlideRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveSlideRequestModel>;
    requiredFields: (keyof SaveSlideRequestModel)[];
    bodyData: SaveSlideRequestModel;
};

export const useSaveSlideDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManageSlideData, SlideListInTableModel>,
    bodyData: SaveSlideRequestModel,
    closeModalWithData: (value: SlideListInTableModel) => void
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<SlideListInTableModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);
        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<SaveSlideRequestModel, SlideListInTableModel> = {
        setInProgress,
        path: "/api/admin/slides-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveSlideRequestModel, SlideListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

