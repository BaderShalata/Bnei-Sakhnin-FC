import {MODAL_IDS } from "@/custom_components/Modal/modalIDs";
import { createModalHook } from "@/custom_hooks/formHooks/createModalHook";
import type {SelectOptionModel} from "@nextjs-shared/shared";
import CreateOptionForm from "@/custom_components/common/CreateOptionForm";

export interface CreateOptionModalInput {
    apiPath: string;
    prefillName?: string;
    dialogTitleKey?: string;
    dialogTitle?: string;
    fieldLabelKey?: string;
    placeholderKey?: string;
    extraBody?: Record<string, unknown>;
    method?: "POST";
    mapSuccessToOption?: (serverData: unknown) => SelectOptionModel;
}

export type CreateOptionModalOutput = SelectOptionModel;

export const useCreateOptionModal = createModalHook<
    CreateOptionModalInput,
    CreateOptionModalOutput
>({
    allowed: "Users",
    modalId: MODAL_IDS.CREATE_OPTION_MODAL,
    dialogTitleKey: "createOption",
    FormComponent: CreateOptionForm,
});
