import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {clientValidationSchema} from "@/custom_validations/admin/playerManagement/savePlayerValidation.client";
import type {
    SavePlayerRequestModel,
    PlayerListInTableModel,
    ManagePlayerData, // <-- add this generic for props
} from "@/custom_models/admin/player/playerModels";

type ReturnShape = {
    register: UseFormRegister<SavePlayerRequestModel>;
    errors: FieldErrors<SavePlayerRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SavePlayerRequestModel>;
    requiredFields: (keyof SavePlayerRequestModel)[];
    bodyData: SavePlayerRequestModel;
};

export const useSavePlayerDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManagePlayerData, PlayerListInTableModel>,
    bodyData: SavePlayerRequestModel,
    closeModalWithData: (value: PlayerListInTableModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<PlayerListInTableModel>
    ): Promise<void> => {
        if (props.modalId) closeModal(props.modalId);

        const item = res.success?.data;
        if (item) {
            closeModalWithData(item);
        }
        // else: backend didn't return the item; nothing to pass upward
    };

    const onError = async (): Promise<void> => {
        // optional logging
    };

    const formProps: UseFormHandlerProps<SavePlayerRequestModel, PlayerListInTableModel> = {
        setInProgress,
        path: "/api/admin/player-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SavePlayerRequestModel, PlayerListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

