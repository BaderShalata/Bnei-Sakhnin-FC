import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManageSlideData,
    SlideListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import ManageSlideForm from "@/custom_components/admin/slidesManagement/ManageSlideForm";

export const useManageSlideModal = createModalHook<
    ManageSlideData,          // input to the modal
    SlideListInTableModel     // output row returned on save
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_SLIDE_MODAL,
    dialogTitleKey: "manageSlide",
    FormComponent: ManageSlideForm,
});
