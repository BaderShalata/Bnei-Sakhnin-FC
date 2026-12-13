import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SaveStadiumRequestModel,
    StadiumListInTableModel,
    ManageStadiumData,
} from "@/custom_models/admin/stadium/stadiumModels";
import {clientValidationSchema} from "@/custom_validations/admin/stadiumsManagement/saveStadiumValidation.client";

type ReturnShape = {
    register: UseFormRegister<SaveStadiumRequestModel>;
    errors: FieldErrors<SaveStadiumRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveStadiumRequestModel>;
    requiredFields: (keyof SaveStadiumRequestModel)[];
    bodyData: SaveStadiumRequestModel;
};

export const useSaveStadiumDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManageStadiumData, StadiumListInTableModel>,
    bodyData: SaveStadiumRequestModel,
    closeModalWithData: (value: StadiumListInTableModel) => void
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<StadiumListInTableModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);
        const item = res.success?.data;
        if (item) closeModalWithData(item);
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<SaveStadiumRequestModel, StadiumListInTableModel> = {
        setInProgress,
        path: "/api/admin/stadiums-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveStadiumRequestModel, StadiumListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

