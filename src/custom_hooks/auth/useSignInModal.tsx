import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {MODAL_IDS} from "@/config/modalIDs";
import SignInForm from "@/custom_components/website/user/SignInForm";

export const useSignInModal = createModalHook({
    allowed: "Guests",
    dialogMaxWidthClass: "club-auth-dialog club-signin-dialog",
    withMinHeight: false,
    modalId: MODAL_IDS.SIGN_IN,
    FormComponent: SignInForm,
    dialogTitleKey: "signIn",
});
