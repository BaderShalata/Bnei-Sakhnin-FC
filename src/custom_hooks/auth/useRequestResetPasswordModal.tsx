import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {LoadFormRequestResetPasswordRequestModel, RequestResetPasswordSuccessResponseModel} from "@nextjs-shared/shared";
import RequestResetPasswordForm from "@/custom_components/website/user/RequestResetPasswordForm";

export const useRequestResetPasswordModal = createModalHook<
    LoadFormRequestResetPasswordRequestModel,  // input
    RequestResetPasswordSuccessResponseModel   // output
>({
    allowed: "Guests",
    modalId: MODAL_IDS.REQUEST_RESET_PASSWORD_MODAL,
    dialogTitleKey: "passwordResetRequest",
    FormComponent: RequestResetPasswordForm,
});
