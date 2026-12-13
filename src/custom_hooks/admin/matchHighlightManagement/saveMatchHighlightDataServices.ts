import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {
    clientValidationSchema,
} from "@/custom_validations/admin/matchHighlightManagement/saveMatchHighlightValidation.client";

import type {
    SaveMatchHighlightRequestModel,
    MatchHighlightListInTableModel,
    ManageMatchHighlightData,
} from "@/custom_models/admin/matchHighlight/matchHighlightModels";

type ReturnShape = {
    register: UseFormRegister<SaveMatchHighlightRequestModel>;
    errors: FieldErrors<SaveMatchHighlightRequestModel>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveMatchHighlightRequestModel>;
    requiredFields: (keyof SaveMatchHighlightRequestModel)[];
    bodyData: SaveMatchHighlightRequestModel;
};

export const useSaveMatchHighlightDataServices = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<ManageMatchHighlightData, MatchHighlightListInTableModel>,
    bodyData: SaveMatchHighlightRequestModel,
    closeModalWithData: (value: MatchHighlightListInTableModel) => void,
): ReturnShape => {
    const {closeModal} = useModalStore();

    const onSuccess = async (
        res: ServerSuccessModel<MatchHighlightListInTableModel>
    ): Promise<void> => {
        const item = res.success?.data; // type: MatchHighlightListInTableModel | undefined

        if (props.modalId) closeModal(props.modalId);

        if (item) {
            closeModalWithData(item);
        }
    };

    const onError = async (): Promise<void> => {
        // optional logging
    };

    const formProps: UseFormHandlerProps<
        SaveMatchHighlightRequestModel,
        MatchHighlightListInTableModel
    > = {
        setInProgress,
        path: "/api/admin/match-highlight-management/save",
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} = useFormHandler<SaveMatchHighlightRequestModel, MatchHighlightListInTableModel>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

