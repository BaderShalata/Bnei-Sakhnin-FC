import React, {Dispatch, SetStateAction} from "react";
import type {FieldErrors, UseFormRegister} from "react-hook-form";
import {useFormHandler} from "@/custom_hooks/formHooks/useFormHandler";
import {type FormPropsModel, type ServerSuccessModel, type SelectOptionModel} from "@nextjs-shared/shared";
import type {UseFormHandlerProps} from "@nextjs-shared/shared";
import {useModalStore} from "@nextjs-shared/shared";
import {clientValidationSchema} from "@/custom_validations/common/saveCreateOptionValidation.client";
import type {EditOptionModalInput} from "@/custom_hooks/common/useEditOptionModal";
import {languages} from "@/config/localizationConfig";
import {getInputLanguages, mapKeysToThreeCharLocales, type MultiLangValue} from "@nextjs-shared/shared";

type Req = { name: MultiLangValue };
type Server = unknown;
type Close = SelectOptionModel;
type PropsData = EditOptionModalInput;

type ReturnShape = {
    register: UseFormRegister<Req>;
    errors: FieldErrors<Req>;
    onSubmit: (e?: React.FormEvent<HTMLFormElement>) => void;
    requiredFields: (keyof Req)[];
};

function normalizeTo3Char(raw: unknown): MultiLangValue {
    if (typeof raw === "string") {
        const s = raw.trim();
        const out: MultiLangValue = {};
        for (const code of getInputLanguages(languages)) out[code] = s;
        return mapKeysToThreeCharLocales(out);
    }
    if (raw && typeof raw === "object") {
        return mapKeysToThreeCharLocales(raw as MultiLangValue);
    }
    return {};
}

export const useSaveUpdateOptionService = (
    setInProgress: Dispatch<SetStateAction<boolean>>,
    props: FormPropsModel<PropsData, Close>,
    bodyData: Req,
    closeModalWithData: (value: Close) => void
): ReturnShape => {
    const {closeModal} = useModalStore();
    const apiPath = props.data?.apiPath ?? "/api/_missing_path";
    const method: "PUT" | "PATCH" = props.data?.method ?? "PUT";

    const onSuccess = async (data: ServerSuccessModel<unknown>): Promise<void> => {
        const raw = data?.success?.data ?? data;
        const prev = props.data?.option;

        const mapped: SelectOptionModel =
            props.data?.mapSuccessToOption?.(raw, prev as SelectOptionModel) ??
            (() => {
                const r = raw as Record<string, unknown>;
                const id = String(
                    (r?.id as string | number | undefined) ??
                    (r?.interactTypeId as string | number | undefined) ??
                    (r?.manualCategoryId as string | number | undefined) ??
                    prev?.id
                );
                const name3 = normalizeTo3Char(r?.name);
                return {id, name: Object.keys(name3).length ? name3 : prev?.name ?? {}};
            })();

        if (props.modalId) closeModal(props.modalId);
        closeModalWithData(mapped);
    };

    const onError = async (): Promise<void> => {
        /* optional logging */
    };

    const buildBody = (): Req | (Req & Record<string, unknown>) => {
        const twoChar = (bodyData?.name ?? {}) as Record<string, string>;
        const custom = props.data?.buildUpdateBody?.(props.data!.option, twoChar);
        const base = (custom ?? {name: twoChar}) as Req | (Req & Record<string, unknown>);
        return props.data?.extraBody ? ({...(base as object), ...props.data!.extraBody} as Req & Record<string, unknown>) : base;
    };

    const formProps: UseFormHandlerProps<Req, Server> = {
        setInProgress,
        path: apiPath,
        method,
        validationSchema: clientValidationSchema, // schema already used for create/edit (fields compatible with Req)
        onSuccess,
        onError,
        bodyData: buildBody() as Req,
    };

    const {register, errors, onSubmit, requiredFields} = useFormHandler<Req, Server>(formProps);

    // Adapt to UseFormFunctionModel return signature (no trigger there), but keep trigger available for internal use
    const onSubmitWrapper = (e?: React.FormEvent<HTMLFormElement>) => {
        // useFormHandler already returns Promise<void> on submit; wrap to match expected type
        return onSubmit(e);
    };

    return {
        register,
        errors,
        onSubmit: onSubmitWrapper,
        requiredFields,
    };
};

