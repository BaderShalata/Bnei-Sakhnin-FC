"use client";
import {useTranslation} from "@/app/i18n/client_translation";
import {stadiumsWords} from "@/custom_utils/stadiumsAdmin";
import {postText} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/stadiumsManagement/stadiumsAdmin.css";
import {ForwardedRef, JSX, useCallback} from "react";
import {forwardRef} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {TabScope} from "@nextjs-shared/shared";

import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";

import {CInput} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";

import type {
    ManageStadiumData,
    ResOfManageStadiumFormData,
    SaveStadiumRequestModel,
    StadiumListInTableModel,
} from "@/custom_models/admin/stadium/stadiumModels";

import {useSaveStadiumDataServices} from "@/custom_hooks/admin/stadiumsManagement/saveStadiumDataServices";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

/* Helpers */
type Props = FormPropsModel<ManageStadiumData, StadiumListInTableModel>;

const emptyStadiumStateAction = (): SaveStadiumRequestModel => ({
    stadiumId: "",
    name: generateEmptyMultiLangValueFromLanguages(languages),
});

const fetchStadiumFormDataAction = async (
    stadiumId?: string
): Promise<ResOfManageStadiumFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManageStadiumFormData>, ManageStadiumData>({
        path: "/api/admin/stadiums-management/data",
        method: "GET",
        body: {stadiumId},
    });
    return res.success?.data ?? null;
};

const mapStadiumServerToRequestAction = (
    server: ResOfManageStadiumFormData | null
): SaveStadiumRequestModel => ({
    ...emptyStadiumStateAction(),
    stadiumId: server?.formData.stadiumId ?? "",
    name: server?.formData.name ?? generateEmptyMultiLangValueFromLanguages(languages),
});

const ManageStadiumForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const fetcherActionMemo = useCallback((id?: string) => fetchStadiumFormDataAction(id), []);

        const selectIdActionMemo = useCallback(
            (d: ManageStadiumData | undefined) => d?.stadiumId,
            []
        );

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
            bodyData,
            ready,
        } = useModalEntityForm<
            SaveStadiumRequestModel,
            ResOfManageStadiumFormData,
            StadiumListInTableModel,
            ManageStadiumData
        >({
            ref,
            props,
            emptyStateAction: emptyStadiumStateAction,
            fetcherAction: fetcherActionMemo,
            toRequestAction: mapStadiumServerToRequestAction,
            saveHookAction: useSaveStadiumDataServices,
            selectIdAction: selectIdActionMemo,
        });

        const {currentLng}=useTranslation();
        const sw=stadiumsWords(currentLng);
        if (!ready) return <CircleLoader sizePx={64}/>;

        return (
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                        <p className="stadium-info">{sw.editorHint}</p>
                        <div className="stadium-form-preview" aria-label={sw.preview}><small>{sw.preview}</small><h3 dir="auto">{postText(bodyData.name,currentLng)||sw.untitled}</h3></div>
                        {/* name (multi-lang) */}
                        <CMultiLangInput
                            name="name"
                            id="name"
                            placeholder={t("stadiumName")}
                            label={t("name")}
                            error={errors.name}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={data?.formData.name}
                            onChange={handleInputChange}
                            isRequired={isRequired("name")}
                        />

                        <details className="stadium-technical"><summary>{sw.technical}</summary>
                        {/* read-only API-driven fields */}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <CInput
                                alwaysLTR
                                name="externalNumericId_ro"
                                id="externalNumericId_ro"
                                placeholder="-"
                                label={t("externalNumericId")}
                                disabled
                                initValue={
                                    data?.formData.externalNumericId != null
                                        ? String(data?.formData.externalNumericId)
                                        : ""
                                }
                            />
                            <CInput
                                alwaysLTR
                                name="mongoObjectId_ro"
                                id="mongoObjectId_ro"
                                placeholder="-"
                                label={t("mongoObjectId")}
                                disabled
                                initValue={data?.formData.mongoObjectId ?? ""}
                            />
                        </div>

                        {/* meta (read-only) */}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <CInput
                                alwaysLTR
                                name="createdAt_ro"
                                id="createdAt_ro"
                                placeholder="-"
                                label={t("createdAt")}
                                disabled
                                initValue={data?.formData.createdAt ?? ""}
                            />
                            <CInput
                                alwaysLTR
                                name="updatedAt_ro"
                                id="updatedAt_ro"
                                placeholder="-"
                                label={t("updatedAt")}
                                disabled
                                initValue={data?.formData.updatedAt ?? ""}
                            />
                        </div>
                        </details>
                    </form>
                </TabScope>
            </div>
        );
    }
);

ManageStadiumForm.displayName = "ManageStadiumForm";
export default ManageStadiumForm;



