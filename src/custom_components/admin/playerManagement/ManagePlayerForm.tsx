"use client";
import PlayerListVisibility from "./PlayerListVisibility";
import {useTranslation} from "@/app/i18n/client_translation";
import {playersWords} from "@/custom_utils/playersAdmin";
import {postText} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/playerManagement/playersAdmin.css";
import {ForwardedRef, JSX} from "react";
import React, {forwardRef, useMemo} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages, normalizeToMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {ManagePlayerData, ResOfManagePlayerFormData, SavePlayerRequestModel, PlayerListInTableModel, } from "@/custom_models/admin/player/playerModels";
import {TabScope} from "@nextjs-shared/shared";
import {useSavePlayerDataServices} from "@/custom_hooks/admin/playerManagement/savePlayerDataServices";

/* Required components */
import ComboBox from "@/custom_components/Form/ComboBox";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import type {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import MarkdownTextArea from "@/custom_components/Form/MarkdownTextArea";
import {markdownGroups} from "@/config/form/markdownGroupsConfig";

import {playerProfileImageKey} from "@/config/mediaUploadProcessesConfig";
import {CDateInput, CDateTimeInput, Checkbox, CInput} from "@nextjs-shared/shared";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

type Props = FormPropsModel<ManagePlayerData, PlayerListInTableModel>;

/** Creates an empty request state */
const emptyStateAction = (): SavePlayerRequestModel => ({
    playerId: "",

    name: generateEmptyMultiLangValueFromLanguages(languages),
    slug: generateEmptyMultiLangValueFromLanguages(languages),
    slugKey: "",

    biography: generateEmptyMultiLangValueFromLanguages(languages),

    profileImageMediaId: null,
    profileImageUrl: "",

    role: null,
    positionPrimary: null,
    positionSecondary: null,
    shirtNumber: null,
    preferredFoot: null,

    dateOfBirth: null,
    heightCm: null,
    weightKg: null,

    nationalityCountryId: null,

    joinedAt: null,
    leftAt: null,

    status: "PUBLISHED",
    visibility: "PUBLIC",
    isFeatured: false,
    pinnedOrder: null,
    publishedAt: null,
});

/** Fetches form data/lookups from server */
const fetchFormDataAction = async (playerId?: string): Promise<ResOfManagePlayerFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManagePlayerFormData>, ManagePlayerData>({
        path: "/api/admin/player-management/data",
        method: "GET",
        body: {playerId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapServerToRequestAction = (server: ResOfManagePlayerFormData | null): SavePlayerRequestModel => ({
    ...emptyStateAction(),
    playerId: server?.formData.playerId ?? "",

    // 🔒 Always normalize multi-language fields
    name: normalizeToMultiLangValueFromLanguages(languages, server?.formData.name),
    slug: normalizeToMultiLangValueFromLanguages(languages, server?.formData.slug),
    slugKey: server?.formData.slugKey ?? "",

    biography: normalizeToMultiLangValueFromLanguages(languages, server?.formData.biography),

    profileImageMediaId: server?.formData.profileImageMediaId ?? null,
    profileImageUrl: server?.formData.profileImageUrl ?? "",

    role: (server?.formData.role as string | null | undefined) ?? null,
    positionPrimary: (server?.formData.positionPrimary as string | null | undefined) ?? null,
    positionSecondary: (server?.formData.positionSecondary as string | null | undefined) ?? null,
    shirtNumber: server?.formData.shirtNumber ?? null,
    preferredFoot: (server?.formData.preferredFoot as string | null | undefined) ?? null,

    dateOfBirth: server?.formData.dateOfBirth ?? null,
    heightCm: server?.formData.heightCm ?? null,
    weightKg: server?.formData.weightKg ?? null,

    nationalityCountryId: server?.formData.nationalityCountryId ?? null,

    joinedAt: server?.formData.joinedAt ?? null,
    leftAt: server?.formData.leftAt ?? null,

    status: server?.formData.status ?? "PUBLISHED",
    visibility: server?.formData.visibility ?? "PUBLIC",
    isFeatured: server?.formData.isFeatured ?? false,
    pinnedOrder: server?.formData.pinnedOrder ?? null,
    publishedAt: server?.formData.publishedAt ?? null,
});

/** Find SelectOptionModel in PaginationModel by id */
const findOptionById = (pm?: PaginationModel | null, id?: string | null): SelectOptionModel | null => {
    if (!pm || !pm.data || !Array.isArray(pm.data) || !id) return null;
    return pm.data.find((opt: SelectOptionModel): boolean => opt.id === id) ?? null;
};

const ManagePlayerForm = forwardRef<FormRefModel, Props>(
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
            bodyData,
            ready,
        } =
            useModalEntityForm<SavePlayerRequestModel, ResOfManagePlayerFormData, PlayerListInTableModel, ManagePlayerData>({
                ref,
                props,
                emptyStateAction,
                fetcherAction: fetchFormDataAction,
                toRequestAction: mapServerToRequestAction,
                saveHookAction: useSavePlayerDataServices,
                selectIdAction: (d: ManagePlayerData | undefined): string | undefined => d?.playerId || undefined,
            });

        const {currentLng}=useTranslation();
        const pw=playersWords(currentLng);
        // init options
        const statusInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.statusesList ?? null, data?.formData.status ?? null),
            [data?.lookups.statusesList, data?.formData.status],
        );
        const visibilityInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null =>
                findOptionById(data?.lookups.visibilitiesList ?? null, data?.formData.visibility ?? null),
            [data?.lookups.visibilitiesList, data?.formData.visibility],
        );
        const roleInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.rolesList ?? null, data?.formData.role as string | null),
            [data?.lookups.rolesList, data?.formData.role],
        );
        const posPrimaryInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null =>
                findOptionById(data?.lookups.positionsList ?? null, data?.formData.positionPrimary as string | null),
            [data?.lookups.positionsList, data?.formData.positionPrimary],
        );
        const posSecondaryInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null =>
                findOptionById(data?.lookups.positionsList ?? null, data?.formData.positionSecondary as string | null),
            [data?.lookups.positionsList, data?.formData.positionSecondary],
        );
        const footInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null =>
                findOptionById(data?.lookups.preferredFeetList ?? null, data?.formData.preferredFoot as string | null),
            [data?.lookups.preferredFeetList, data?.formData.preferredFoot],
        );
        const countryInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null =>
                findOptionById(data?.lookups.countriesList ?? null, data?.formData.nationalityCountryId ?? null),
            [data?.lookups.countriesList, data?.formData.nationalityCountryId],
        );

        if (!ready) return <CircleLoader sizePx={64}/>;

        return (
            <div className="p-6 sm:p-8 player-editor">
                <p className="player-editor-hint">{pw.editorHint}</p>
                <div className="player-editor-preview" aria-label={pw.preview}><b>{bodyData.shirtNumber??"—"}</b><div><small>{pw.preview}</small><h3 dir="auto">{postText(bodyData.name,currentLng)||pw.untitled}</h3></div></div>
                <TabScope loop>
                    <form className="flex flex-col gap-8" onSubmit={onSubmit}>
                        {/* SECTION: Main content */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("mainContent")}</h3>

                            <CMultiLangInput
                                name="name"
                                id="name"
                                placeholder={t("playerNamePlaceholder")}
                                label={t("name")}
                                error={errors.name}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.name}
                                onChange={handleInputChange}
                                isRequired={isRequired("name")}
                                tipText={t("nameTip")}
                            />

                            <MarkdownTextArea
                                name="biography"
                                id="biography"
                                placeholder={t("playerBioPlaceholder")}
                                label={t("biography")}
                                error={errors.biography}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.biography}
                                handleInputChange={handleInputChange}
                                isRequired={false}
                                onChange={handleInputChange}
                                tipText={t("biographyTip")}
                                markdownGroups={markdownGroups}
                            />
                        </div>

                        {/* SECTION: Media */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("media")}</h3><p className="player-editor-hint">{pw.photoHint}</p>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <SingleFileDropzone
                                    processKey={playerProfileImageKey}
                                    name="profileImageMediaId"
                                    id="profileImageMediaId"
                                    label={t("profileImageMedia")}
                                    error={errors.profileImageMediaId}
                                    disabled={inProgress}
                                    initValue={data?.formData.profileImage ?? null}
                                    onChangeAction={handleInputChange}
                                    tipText={t("profileImageMediaTip")}
                                />
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="profileImageUrl"
                                    id="profileImageUrl"
                                    placeholder={t("profileImageUrlPlaceholder")}
                                    label={t("profileImageUrl")}
                                    error={errors.profileImageUrl}
                                    disabled={inProgress}
                                    initValue={data?.formData.profileImageUrl ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("profileImageUrlTip")}
                                />
                            </div>
                        </div>

                        {/* SECTION: Football info */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("footballInfo")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <ComboBox
                                    name="role"
                                    id="role"
                                    label={t("role")}
                                    error={errors.role}
                                    isRequired={false}
                                    disabled={inProgress}
                                    initValue={roleInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.rolesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("roleTip")}
                                />
                                <ComboBox
                                    name="positionPrimary"
                                    id="positionPrimary"
                                    label={t("positionPrimary")}
                                    error={errors.positionPrimary}
                                    isRequired={false}
                                    disabled={inProgress}
                                    initValue={posPrimaryInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.positionsList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("positionPrimaryTip")}
                                />
                                <ComboBox
                                    name="positionSecondary"
                                    id="positionSecondary"
                                    label={t("positionSecondary")}
                                    error={errors.positionSecondary}
                                    isRequired={false}
                                    disabled={inProgress}
                                    initValue={posSecondaryInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.positionsList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("positionSecondaryTip")}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="shirtNumber"
                                    id="shirtNumber"
                                    placeholder={t("shirtNumberPlaceholder")}
                                    label={t("shirtNumber")}
                                    error={errors.shirtNumber}
                                    disabled={inProgress}
                                    initValue={data?.formData.shirtNumber ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("shirtNumberTip")}
                                />
                                <ComboBox
                                    name="preferredFoot"
                                    id="preferredFoot"
                                    label={t("preferredFoot")}
                                    error={errors.preferredFoot}
                                    isRequired={false}
                                    disabled={inProgress}
                                    initValue={footInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.preferredFeetList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("preferredFootTip")}
                                />
                            </div>
                        </div>

                        {/* SECTION: Personal */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("personalInfo")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <CDateInput
                                    name="dateOfBirth"
                                    id="dateOfBirth"
                                    placeholder={t("dateOfBirthPlaceholder")}
                                    label={t("dateOfBirth")}
                                    error={errors.dateOfBirth}
                                    disabled={inProgress}
                                    initValue={data?.formData.dateOfBirth ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("dateOfBirthTip")}
                                />
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="heightCm"
                                    id="heightCm"
                                    placeholder={t("heightCmPlaceholder")}
                                    label={t("heightCm")}
                                    error={errors.heightCm}
                                    disabled={inProgress}
                                    initValue={data?.formData.heightCm ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("heightCmTip")}
                                />
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="weightKg"
                                    id="weightKg"
                                    placeholder={t("weightKgPlaceholder")}
                                    label={t("weightKg")}
                                    error={errors.weightKg}
                                    disabled={inProgress}
                                    initValue={data?.formData.weightKg ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("weightKgTip")}
                                />
                            </div>

                            <ComboBox
                                name="nationalityCountryId"
                                id="nationalityCountryId"
                                label={t("nationalityCountry")}
                                error={errors.nationalityCountryId}
                                isRequired={false}
                                disabled={inProgress}
                                initValue={countryInitOption}
                                onChange={handleInputChange}
                                pagination={data?.lookups.countriesList ?? null}
                                dropdownStrategy="inline"
                                tipText={t("nationalityCountryTip")}
                            />
                        </div>

                        {/* SECTION: Membership timeline */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("membershipTimeline")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <CDateInput
                                    name="joinedAt"
                                    id="joinedAt"
                                    placeholder={t("joinedAtPlaceholder")}
                                    label={t("joinedAt")}
                                    error={errors.joinedAt}
                                    disabled={inProgress}
                                    initValue={data?.formData.joinedAt ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("joinedAtTip")}
                                />
                                <CDateInput
                                    name="leftAt"
                                    id="leftAt"
                                    placeholder={t("leftAtPlaceholder")}
                                    label={t("leftAt")}
                                    error={errors.leftAt}
                                    disabled={inProgress}
                                    initValue={data?.formData.leftAt ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("leftAtTip")}
                                />
                            </div>
                        </div>

                        <PlayerListVisibility playerId={bodyData.playerId} lng={currentLng}/>{/* SECTION: Publishing & ordering */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("publishingAndOrdering")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <ComboBox
                                    name="status"
                                    id="status"
                                    label={t("status")}
                                    error={errors.status}
                                    isRequired={isRequired("status")}
                                    disabled={inProgress}
                                    initValue={statusInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.statusesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("statusTip")}
                                />
                                <ComboBox
                                    name="visibility"
                                    id="visibility"
                                    label={t("visibility")}
                                    error={errors.visibility}
                                    isRequired={isRequired("visibility")}
                                    disabled={inProgress}
                                    initValue={visibilityInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.visibilitiesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("visibilityTip")}
                                />
                                <Checkbox
                                    t={t}
                                    id="isFeatured"
                                    name="isFeatured"
                                    label={t("isFeatured")}
                                    disabled={inProgress}
                                    error={errors.isFeatured}
                                    isRequired={isRequired("isFeatured")}
                                    initialValue={Boolean(data?.formData.isFeatured)}
                                    onChange={handleInputChange}
                                    tipText={t("isFeaturedTip")}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="pinnedOrder"
                                    id="pinnedOrder"
                                    placeholder={t("pinnedOrderPlaceholder")}
                                    label={t("pinnedOrder")}
                                    error={errors.pinnedOrder}
                                    disabled={inProgress}
                                    initValue={data?.formData.pinnedOrder ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("pinnedOrderTip")}
                                />
                                <CDateTimeInput
                                    t={t}
                                    name="publishedAt"
                                    id="publishedAt"
                                    placeholder={t("publishedAtPlaceholder")}
                                    label={t("publishedAt")}
                                    error={errors.publishedAt}
                                    disabled={inProgress}
                                    initValue={data?.formData.publishedAt ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("publishedAtTip")}
                                />
                            </div>
                        </div>
                        {/* SECTION: Slugs */}
                        <div className="space-y-4 player-editor-section">
                            <h3 className="text-base font-semibold">{t("titlesAndSlugs")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="slugKey"
                                    id="slugKey"
                                    placeholder={t("slugKeyPlaceholder")}
                                    label={t("slugKey")}
                                    error={errors.slugKey}
                                    disabled={inProgress}
                                    initValue={data?.formData.slugKey ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("slugKeyTip")}
                                />
                                <CMultiLangInput
                                    name="slug"
                                    id="slug"
                                    placeholder={t("playerSlugPlaceholder")}
                                    label={t("slug")}
                                    error={errors.slug}
                                    disabled={inProgress}
                                    formLocale={formLocale}
                                    toggleLocale={toggle}
                                    initValue={data?.formData.slug}
                                    onChange={handleInputChange}
                                    isRequired={false}
                                    tipText={t("slugTip")}
                                />
                            </div>
                        </div>

                    </form>
                </TabScope>
            </div>
        );
    },
);

ManagePlayerForm.displayName = "ManagePlayerForm";
export default ManagePlayerForm;



