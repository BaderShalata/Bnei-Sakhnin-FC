import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManageSliderData,
    SliderListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import ManageSliderForm from "@/custom_components/admin/sliderManagement/ManageSliderForm.tsx";

export const useManageSliderModal = createModalHook<
    ManageSliderData, // input
    SliderListInTableModel // output
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_SLIDER_MODAL,
    dialogTitleKey: "manageSlider",
    FormComponent: ManageSliderForm,
});
