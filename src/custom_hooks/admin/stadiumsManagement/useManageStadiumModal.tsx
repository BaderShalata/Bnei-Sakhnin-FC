import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManageStadiumData,
    StadiumListInTableModel,
} from "@/custom_models/admin/stadium/stadiumModels";
import ManageStadiumForm from "@/custom_components/admin/stadiumsManagement/ManageStadiumForm";

export const useManageStadiumModal = createModalHook<
    ManageStadiumData,
    StadiumListInTableModel
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_STADIUM_MODAL,
    dialogTitleKey: "manageStadium",
    FormComponent: ManageStadiumForm,
});
