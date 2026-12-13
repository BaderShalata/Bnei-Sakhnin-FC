import {MODAL_IDS} from "@/custom_components/Modal/modalIDs";
import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import type {FilterModel} from "@nextjs-shared/shared";
import {OpenFilterModalModel} from "@nextjs-shared/shared";
import FilterUsersForm from "@/custom_components/admin/UserManagement/FilterUsersForm";

export const useFilterUsersModal = createModalHook<
    OpenFilterModalModel, // input
    FilterModel[]         // output
>({
    allowed: "Users",
    modalId: MODAL_IDS.FILTER_USERS_MODAL,
    dialogTitleKey: "filterUsers",
    FormComponent: FilterUsersForm,
    acceptButtonText: "filter",
});
