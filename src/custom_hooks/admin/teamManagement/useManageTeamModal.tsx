import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {ManageTeamData, TeamListInTableModel} from "@/custom_models/admin/team/teamModels";
import ManageTeamForm from "@/custom_components/admin/teamManagement/ManageTeamForm";

export const useManageTeamModal = createModalHook<ManageTeamData, TeamListInTableModel>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_TEAM_MODAL,
    dialogTitleKey: "manageTeam",
    FormComponent: ManageTeamForm,
});
