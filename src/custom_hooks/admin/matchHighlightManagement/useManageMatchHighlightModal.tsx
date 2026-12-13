import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManageMatchHighlightData,
    MatchHighlightListInTableModel,
} from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import ManageMatchHighlightForm from "@/custom_components/admin/matchHighlightManagement/ManageMatchHighlightForm";

export const useManageMatchHighlightModal = createModalHook<
    ManageMatchHighlightData,
    MatchHighlightListInTableModel
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_MATCH_HIGHLIGHT_MODAL,
    dialogTitleKey: "manageMatchHighlight",
    FormComponent: ManageMatchHighlightForm,
});
