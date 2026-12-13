import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManagePostData,
    PostListInTableModel,
} from "@/custom_models/admin/post/postModels";
import ManagePostForm from "@/custom_components/admin/postManagement/ManagePostForm";

export const useManagePostModal = createModalHook<
    ManagePostData, // input
    PostListInTableModel // output
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_POST_MODAL,
    dialogTitleKey: "managePost",
    FormComponent: ManagePostForm,
});
