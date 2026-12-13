import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {ViewContactData, ContactListInTableModel} from "@/custom_models/admin/contact/contactAdminModels";
import ViewContactSubmissionForm from "@/custom_components/admin/Contact/ViewContactSubmissionForm";

export const useViewContactSubmissionModal = createModalHook<
    ViewContactData,        // input to modal
    ContactListInTableModel // output: (not used for save, can be same row if you wanted)
>({
    allowed: "Users",
    readOnly: true,
    modalId: MODAL_IDS.VIEW_CONTACT_SUBMISSION,
    dialogTitleKey: "contactSubmission",
    FormComponent: ViewContactSubmissionForm,
});
