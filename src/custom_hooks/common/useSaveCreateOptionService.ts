import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister, UseFormTrigger} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel, type SelectOptionModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {clientValidationSchema} from "@/custom_validations/common/saveCreateOptionValidation.client";
import type {CreateOptionModalInput} from "@/custom_hooks/common/useCreateOptionModal";
import {ConsoleUtils} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";

type SaveCreateOptionRequest = {
    name: MultiLangValue;
};

type ReturnShape = {
    register: UseFormRegister<SaveCreateOptionRequest>;
    errors: FieldErrors<SaveCreateOptionRequest>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    trigger: UseFormTrigger<SaveCreateOptionRequest>;
    requiredFields: (keyof SaveCreateOptionRequest)[];
    bodyData: SaveCreateOptionRequest;
};

export const useSaveCreateOptionService = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<CreateOptionModalInput, SelectOptionModel>,
    bodyData: SaveCreateOptionRequest,
    closeModalWithData: (value: SelectOptionModel) => void
): ReturnShape => {
    const {closeModal} = useModalStore();
    const apiPath = props.data?.apiPath ?? "/api/_missing_path";

    const onSuccess = async (data: ServerSuccessModel<unknown>): Promise<void> => {
        const option: SelectOptionModel = data.success.data as SelectOptionModel;
        if (props.modalId) closeModal(props.modalId);
        ConsoleUtils.log(option);
        closeModalWithData(option);
    };

    const onError = async (): Promise<void> => {
        /* optional logging */
    };

    const formProps: UseFormHandlerProps<SaveCreateOptionRequest, unknown> = {
        setInProgress,
        path: apiPath,
        validationSchema: clientValidationSchema,
        onSuccess,
        onError,
        bodyData: props.data?.extraBody
            ? ({...bodyData, ...props.data.extraBody} as SaveCreateOptionRequest)
            : bodyData,
    };

    const {register, errors, onSubmit, trigger, requiredFields} =
        useFormHandler<SaveCreateOptionRequest, unknown>(formProps);

    return {register, errors, onSubmit, trigger, requiredFields, bodyData};
};

