import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {
    ManagePostCategoryData,
    PostCategoryListInTableModel,
} from "@/custom_models/admin/postCategory/postCategoryModels";
import ManagePostCategoryForm from "@/custom_components/admin/postCategoryManagement/ManagePostCategoryForm";

export const useManagePostCategoryModal = createModalHook<
    ManagePostCategoryData, // input
    PostCategoryListInTableModel // output
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_POST_CATEGORY_MODAL,
    dialogTitleKey: "managePostCategory",
    FormComponent: ManagePostCategoryForm,
});
