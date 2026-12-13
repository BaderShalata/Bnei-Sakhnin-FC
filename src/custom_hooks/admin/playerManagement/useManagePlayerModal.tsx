import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManagePlayerData,
    PlayerListInTableModel,
} from "@/custom_models/admin/player/playerModels";
import ManagePlayerForm from "@/custom_components/admin/playerManagement/ManagePlayerForm";

export const useManagePlayerModal = createModalHook<
    ManagePlayerData,
    PlayerListInTableModel
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_PLAYER_MODAL,
    dialogTitleKey: "managePlayer",
    FormComponent: ManagePlayerForm,
});
