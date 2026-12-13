import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import {ManageUserData, UserListInTableModel} from "@/custom_models/admin/usersManagement/userManagmentModels";
import ManageUserForm from "@/custom_components/admin/UserManagement/ManageUserForm";

export const useManageUserModal = createModalHook<
    ManageUserData, // input
    UserListInTableModel              // output
>({
    allowed: "Users",
    modalId: MODAL_IDS.MANAGE_USER,
    dialogTitleKey: "manageUserProfile",
    FormComponent: ManageUserForm,
});
