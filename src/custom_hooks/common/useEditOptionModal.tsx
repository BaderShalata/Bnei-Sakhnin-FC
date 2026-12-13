import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {SelectOptionModel} from "@nextjs-shared/shared";
import EditOptionForm from "@/custom_components/common/EditOptionForm";

export interface EditOptionModalInput {
    apiPath: string;
    option: SelectOptionModel;
    dialogTitleKey?: string;
    dialogTitle?: string;
    fieldLabelKey?: string;
    placeholderKey?: string;
    extraBody?: Record<string, unknown>;
    method?: "PUT" | "PATCH";
    buildUpdateBody?: (
        prev: SelectOptionModel,
        localizedTwoChar: Record<string, string>
    ) => unknown;
    mapSuccessToOption?: (serverData: unknown, prev: SelectOptionModel) => SelectOptionModel;
}

export type EditOptionModalOutput = SelectOptionModel;

export const useEditOptionModal = createModalHook<
    EditOptionModalInput,
    EditOptionModalOutput
>({
    allowed: "Users",
    modalId: MODAL_IDS.EDIT_OPTION_MODAL,
    dialogTitleKey: "editOption",
    FormComponent: EditOptionForm,
});
