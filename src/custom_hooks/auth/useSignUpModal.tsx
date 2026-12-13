import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import SignUpForm from "@/custom_components/website/user/SignUpForm";

export const useSignUpModal = createModalHook({
    allowed: "Guests",
    dialogMaxWidthClass: "club-auth-dialog club-signup-dialog",
    withMinHeight: false,
    modalId: MODAL_IDS.SIGN_UP,
    FormComponent: SignUpForm,
    dialogTitleKey: "signUp",
});
