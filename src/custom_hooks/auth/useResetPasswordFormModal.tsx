import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {RequestResetPasswordSuccessResponseModel, ResetPasswordCodeSuccessResponseModel} from "@nextjs-shared/shared";
import ResetPasswordCodeForm from "@/custom_components/website/user/ResetPasswordCodeForm";

export const useResetPasswordCodeFormModal = createModalHook<
    RequestResetPasswordSuccessResponseModel, // input
    ResetPasswordCodeSuccessResponseModel     // output
>({
    allowed: "Guests",
    modalId: MODAL_IDS.RESET_PASSWORD_FORM_MODAL,
    dialogTitleKey: "passwordResetRequest",
    FormComponent: ResetPasswordCodeForm,
});
