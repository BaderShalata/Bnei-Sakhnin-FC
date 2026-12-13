import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {FormPropsModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import type {
    SaveTeamRequestModel,
    TeamListInTableModel,
    ManageTeamData,
} from "@/custom_models/admin/team/teamModels";
import {clientValidationSchema} from "@/custom_validations/admin/teamManagement/saveTeamValidation.client";

type ReturnShape = {
    register: UseFormRegister<SaveTeamRequestModel>;
    errors: FieldErrors<SaveTeamRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveTeamRequestModel>;
    requiredFields: (keyof SaveTeamRequestModel)[];
    bodyData: SaveTeamRequestModel;
};

export const useSaveTeamDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManageTeamData, TeamListInTableModel>,
    bodyData: SaveTeamRequestModel,
    closeModalWithData: (value: TeamListInTableModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (res: ServerSuccessModel<TeamListInTableModel>): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);
        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
    };

    const formProps: UseFormHandlerProps<SaveTeamRequestModel, TeamListInTableModel> = {
        setInProgress,
        path: "/api/admin/team-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveTeamRequestModel, TeamListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

