import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {ViewNewsletterData, NewsletterListInTableModel} from "@/custom_models/admin/newsletter/newsletterAdminModels";
import ViewNewsletterSubscriptionForm from "@/custom_components/admin/Newsletter/ViewNewsletterSubscriptionForm";

export const useViewNewsletterSubscriptionModal = createModalHook<
    ViewNewsletterData,
    NewsletterListInTableModel
>({
    allowed: "Users",
    readOnly: true,
    modalId: MODAL_IDS.VIEW_NEWSLETTER_SUBSCRIPTION,
    dialogTitleKey: "newsletterSubscription",
    FormComponent: ViewNewsletterSubscriptionForm,
});
