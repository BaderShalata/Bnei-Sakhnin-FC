"use client";
import type {ForwardedRef, JSX} from "react";
import {forwardRef} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {CInput, Checkbox} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {
    ManageSliderData,
    ResOfManageSliderFormData,
    SaveSliderRequestModel,
    SliderListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import {TabScope} from "@nextjs-shared/shared";
import {useSaveSliderDataServices} from "@/custom_hooks/admin/sliderManagement/saveSliderDataServices";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

type Props = FormPropsModel<ManageSliderData, SliderListInTableModel>;

/** Creates an empty request state */
const emptySliderStateAction = (): SaveSliderRequestModel => ({
    sliderId: "",
    key: "",
    name: generateEmptyMultiLangValueFromLanguages(languages),
    isActive: true,
});

/** Fetches form data/lookups from server */
const fetchSliderFormDataAction = async (
    sliderId?: string
): Promise<ResOfManageSliderFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManageSliderFormData>, ManageSliderData>({
        path: "/api/admin/slider-management/data",
        method: "GET",
        body: {sliderId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapSliderServerToRequestAction = (
    server: ResOfManageSliderFormData | null
): SaveSliderRequestModel => ({
    ...emptySliderStateAction(),
    sliderId: server?.formData.sliderId ?? "",
    key: server?.formData.key ?? "",
    name: server?.formData.name ?? generateEmptyMultiLangValueFromLanguages(languages),
    isActive: server?.formData.isActive ?? true,
});

const ManageSliderForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const {
            t,
            inProgress,
            errors,
            onSubmit,
            isRequired,
            formLocale,
            toggle,
            handleInputChange,
            data,
            ready,
        } = useModalEntityForm<
            SaveSliderRequestModel,
            ResOfManageSliderFormData,
            SliderListInTableModel,
            ManageSliderData
        >({
            ref,
            props,
            emptyStateAction: emptySliderStateAction,
            fetcherAction: fetchSliderFormDataAction,
            toRequestAction: mapSliderServerToRequestAction,
            saveHookAction: useSaveSliderDataServices,
            selectIdAction: (d: ManageSliderData | undefined) => d?.sliderId,
        });

        if (!ready) {
            return <CircleLoader sizePx={64}/>;
        }

        return (
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="w-full">
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="key"
                                    id="key"
                                    placeholder={t("sliderKeyPlaceholder")}
                                    label={t("key")}
                                    error={errors.key}
                                    disabled={inProgress}
                                    initValue={data?.formData.key}
                                    onChange={handleInputChange}
                                    isRequired={isRequired("key")}
                                />
                            </div>

                            <div className="w-full">
                                <Checkbox
                                    t={t}
                                    id="isActive"
                                    name="isActive"
                                    label={t("isActive")}
                                    disabled={inProgress}
                                    error={errors.isActive}
                                    isRequired={isRequired("isActive")}
                                    initialValue={Boolean(data?.formData.isActive)}
                                    onChange={handleInputChange}
                                />
                            </div>
                        </div>

                        <div className="w-full">
                                <CMultiLangInput
                                    name="name"
                                    id="name"
                                    placeholder={t("sliderNamePlaceholder")}
                                label={t("name")}
                                error={errors.name}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.name}
                                onChange={handleInputChange}
                                isRequired={isRequired("name")}
                            />
                        </div>
                    </form>
                </TabScope>
            </div>
        );
    }
);

ManageSliderForm.displayName = "ManageSliderForm";
export default ManageSliderForm;



