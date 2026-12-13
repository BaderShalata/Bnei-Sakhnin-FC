import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {ResetPasswordCodeSuccessResponseModel} from "@nextjs-shared/shared";
import ChangePasswordForm from "@/custom_components/website/user/ChangePasswordForm";

export const useChangePasswordFormModal = createModalHook<
    ResetPasswordCodeSuccessResponseModel, // input
    ResetPasswordCodeSuccessResponseModel  // output
>({
    allowed: "Guests",
    modalId: MODAL_IDS.CHANGE_PASSWORD_FORM_MODAL,
    dialogTitleKey: "changePassword",
    FormComponent: ChangePasswordForm,
});
