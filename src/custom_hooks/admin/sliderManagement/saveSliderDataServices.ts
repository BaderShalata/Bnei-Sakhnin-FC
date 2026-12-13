import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SaveSliderRequestModel,
    SliderListInTableModel,
    ManageSliderData,
} from "@/custom_models/admin/slider/sliderModels";
import {clientValidationSchema} from "@/custom_validations/admin/sliderManagement/saveSliderValidation.client";

type ReturnShape = {
    register: UseFormRegister<SaveSliderRequestModel>;
    errors: FieldErrors<SaveSliderRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveSliderRequestModel>;
    requiredFields: (keyof SaveSliderRequestModel)[];
    bodyData: SaveSliderRequestModel;
};

export const useSaveSliderDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManageSliderData, SliderListInTableModel>,
    bodyData: SaveSliderRequestModel,
    closeModalWithData: (value: SliderListInTableModel) => void
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<SliderListInTableModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);
        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<SaveSliderRequestModel, SliderListInTableModel> = {
        setInProgress,
        path: "/api/admin/slider-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveSliderRequestModel, SliderListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

