import {create} from "zustand";
import {BreadcrumbModel} from "@/models/ui/breadcrumbsModels";

type State = {
    breadcrumbList: BreadcrumbModel[];
    setBreadcrumb: (newBreadcrumbs: BreadcrumbModel[]) => void;
    clearBreadcrumb: () => void;
};

const initialState: BreadcrumbModel[] = [
    {key: "dashboard", href: "/admin-panel/admin-dashboard"},
];

const useStore = create<State>((set) => ({
    breadcrumbList: initialState,

    setBreadcrumb: (newBreadcrumbs) =>
        set({
            breadcrumbList: [...initialState, ...newBreadcrumbs],
        }),

    clearBreadcrumb: () => set({breadcrumbList: initialState}),
}));

export default useStore;
