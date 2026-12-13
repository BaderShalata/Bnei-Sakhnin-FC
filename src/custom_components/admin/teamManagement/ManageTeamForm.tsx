"use client";
import {useTranslation} from "@/app/i18n/client_translation";
import {teamsWords,safeTeamColor} from "@/custom_utils/teamsAdmin";
import {postText} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/teamManagement/teamsAdmin.css";
import {ForwardedRef, JSX} from "react";
import React, {forwardRef, useMemo} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {CInput} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {ManageTeamData, ResOfManageTeamFormData, SaveTeamRequestModel, TeamListInTableModel, } from "@/custom_models/admin/team/teamModels";
import {TabScope} from "@nextjs-shared/shared";
import {useSaveTeamDataServices} from "@/custom_hooks/admin/teamManagement/saveTeamDataServices";

/* Required components */
import ComboBox from "@/custom_components/Form/ComboBox";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import type {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

import {teamLogoImageKey} from "@/config/mediaUploadProcessesConfig";

type Props = FormPropsModel<ManageTeamData, TeamListInTableModel>;

/** Creates an empty request state */
const emptyStateAction = (): SaveTeamRequestModel => ({
    teamId: "",

    name: generateEmptyMultiLangValueFromLanguages(languages),
    fullName: generateEmptyMultiLangValueFromLanguages(languages),
    sponsorName: generateEmptyMultiLangValueFromLanguages(languages),
    coachName: generateEmptyMultiLangValueFromLanguages(languages),

    primaryColor: null,
    secondaryColor: null,
    goalieColor: null,
    playerColor: null,

    logoMediaId: null,
    logoUrl: "",
    coverImgUrl: "",

    homeStadiumId: null,
    currentLeagueId: null,

    externalNumericId: null,
    mongoObjectId: "",
    optaId: "",
});

/** Fetches form data/lookups from server */
const fetchFormDataAction = async (teamId?: string): Promise<ResOfManageTeamFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManageTeamFormData>, ManageTeamData>({
        path: "/api/admin/team-management/data",
        method: "GET",
        body: {teamId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapServerToRequestAction = (server: ResOfManageTeamFormData | null): SaveTeamRequestModel => ({
    ...emptyStateAction(),
    teamId: server?.formData.teamId ?? "",

    name: server?.formData.name ?? generateEmptyMultiLangValueFromLanguages(languages),
    fullName: server?.formData.fullName ?? generateEmptyMultiLangValueFromLanguages(languages),
    sponsorName: server?.formData.sponsorName ?? generateEmptyMultiLangValueFromLanguages(languages),
    coachName: server?.formData.coachName ?? generateEmptyMultiLangValueFromLanguages(languages),

    primaryColor: server?.formData.primaryColor ?? null,
    secondaryColor: server?.formData.secondaryColor ?? null,
    goalieColor: server?.formData.goalieColor ?? null,
    playerColor: server?.formData.playerColor ?? null,

    logoMediaId: server?.formData.logoMediaId ?? null,
    logoUrl: server?.formData.logoUrl ?? "",
    coverImgUrl: server?.formData.coverImgUrl ?? "",

    homeStadiumId: server?.formData.homeStadiumId ?? null,
    currentLeagueId: server?.formData.currentLeagueId ?? null,

    externalNumericId: server?.formData.externalNumericId ?? null,
    mongoObjectId: server?.formData.mongoObjectId ?? "",
    optaId: server?.formData.optaId ?? "",
});

/** Find SelectOptionModel in PaginationModel by id */
const findOptionById = (pm?: PaginationModel | null, id?: string | null): SelectOptionModel | null => {
    if (!pm || !pm.data || !Array.isArray(pm.data) || !id) return null;
    return pm.data.find((opt: SelectOptionModel): boolean => opt.id === id) ?? null;
};

const ManageTeamForm = forwardRef<FormRefModel, Props>((props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
    const {
        t, inProgress, errors, onSubmit, isRequired, formLocale, toggle,
        handleInputChange, data, bodyData, ready
    } = useModalEntityForm<
        SaveTeamRequestModel,
        ResOfManageTeamFormData,
        TeamListInTableModel,
        ManageTeamData
    >({
        ref,
        props,
        emptyStateAction,
        fetcherAction: fetchFormDataAction,
        toRequestAction: mapServerToRequestAction,
        saveHookAction: useSaveTeamDataServices,
        selectIdAction: (d) => d?.teamId || undefined,
    });

    // init options
    const leagueInitOption = useMemo(() => findOptionById(data?.lookups.leaguesList, data?.formData.currentLeagueId ?? null),
        [data?.lookups.leaguesList, data?.formData.currentLeagueId]);
    const stadiumInitOption = useMemo(() => findOptionById(data?.lookups.stadiumsList, data?.formData.homeStadiumId ?? null),
        [data?.lookups.stadiumsList, data?.formData.homeStadiumId]);

    const {currentLng}=useTranslation();
    const tw=teamsWords(currentLng);
    if (!ready) return <CircleLoader sizePx={64}/>;

    return (
        <div className="p-6 sm:p-8">
            <TabScope loop>
                <form className="flex flex-col gap-8" onSubmit={onSubmit}>
                    <p className="team-editor-hint">{tw.editorHint}</p>
                    <div className="team-editor-preview" aria-label={tw.preview}><div className="team-colours" aria-hidden="true"><i style={{background:safeTeamColor(bodyData.primaryColor)}}/><i style={{background:safeTeamColor(bodyData.secondaryColor)}}/></div><small>{tw.preview}</small><h3 dir="auto">{postText(bodyData.name,currentLng)||tw.untitled}</h3></div>
                    {/* SECTION: Main content */}
                    <div className="space-y-4 team-editor-section">
                        <h3 className="text-base font-semibold">{t("mainContent")}</h3>

                        <CMultiLangInput
                            name="name"
                            id="name"
                            placeholder={t("teamNamePlaceholder")}
                            label={t("name")}
                            error={errors.name}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={data?.formData.name}
                            onChange={handleInputChange}
                            isRequired={isRequired("name")}
                            tipText={t("teamNameTip")}
                        />

                        <CMultiLangInput
                            name="fullName"
                            id="fullName"
                            placeholder={t("teamFullNamePlaceholder")}
                            label={t("fullName")}
                            error={errors.fullName}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={data?.formData.fullName}
                            onChange={handleInputChange}
                            isRequired={false}
                            tipText={t("teamFullNameTip")}
                        />

                        <CMultiLangInput
                            name="sponsorName"
                            id="sponsorName"
                            placeholder={t("sponsorNamePlaceholder")}
                            label={t("sponsorName")}
                            error={errors.sponsorName}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={data?.formData.sponsorName}
                            onChange={handleInputChange}
                            isRequired={false}
                            tipText={t("sponsorNameTip")}
                        />

                        <CMultiLangInput
                            name="coachName"
                            id="coachName"
                            placeholder={t("coachNamePlaceholder")}
                            label={t("coachName")}
                            error={errors.coachName}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={data?.formData.coachName}
                            onChange={handleInputChange}
                            isRequired={false}
                            tipText={t("coachNameTip")}
                        />
                    </div>

                    {/* SECTION: Media */}
                    <div className="space-y-4 team-editor-section">
                        <h3 className="text-base font-semibold">{t("media")}</h3><p className="team-editor-hint">{tw.photoHint}</p>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <SingleFileDropzone
                                processKey={teamLogoImageKey}
                                name="logoMediaId"
                                id="logoMediaId"
                                label={t("logoMedia")}
                                error={errors.logoMediaId}
                                disabled={inProgress}
                                initValue={data?.formData.logo ?? null}
                                onChangeAction={handleInputChange}
                                tipText={t("logoMediaTip")}
                            />
                            <CInput
                                alwaysLTR
                                type="text"
                                name="logoUrl"
                                id="logoUrl"
                                placeholder={t("logoUrlPlaceholder")}
                                label={t("logoUrl")}
                                error={errors.logoUrl}
                                disabled={inProgress}
                                initValue={data?.formData.logoUrl ?? ""}
                                onChange={handleInputChange}
                                tipText={t("logoUrlTip")}
                            />
                        </div>

                        <CInput
                            alwaysLTR
                            type="text"
                            name="coverImgUrl"
                            id="coverImgUrl"
                            placeholder={t("coverImgUrlPlaceholder")}
                            label={t("coverImgUrl")}
                            error={errors.coverImgUrl}
                            disabled={inProgress}
                            initValue={data?.formData.coverImgUrl ?? ""}
                            onChange={handleInputChange}
                            tipText={t("coverImgUrlTip")}
                        />
                    </div>

                    {/* SECTION: Colors */}
                    <div className="space-y-4 team-editor-section">
                        <h3 className="text-base font-semibold">{t("colors")}</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <CInput
                                alwaysLTR
                                name="primaryColor"
                                id="primaryColor"
                                placeholder="#RRGGBB or #RRGGBBAA"
                                label={t("primaryColor")}
                                error={errors.primaryColor}
                                disabled={inProgress}
                                initValue={data?.formData.primaryColor ?? ""}
                                onChange={handleInputChange}
                                tipText={t("hexColorTip")}
                            />
                            <CInput
                                alwaysLTR
                                name="secondaryColor"
                                id="secondaryColor"
                                placeholder="#RRGGBB or #RRGGBBAA"
                                label={t("secondaryColor")}
                                error={errors.secondaryColor}
                                disabled={inProgress}
                                initValue={data?.formData.secondaryColor ?? ""}
                                onChange={handleInputChange}
                                tipText={t("hexColorTip")}
                            />
                            <CInput
                                alwaysLTR
                                name="goalieColor"
                                id="goalieColor"
                                placeholder="#RRGGBB or #RRGGBBAA"
                                label={t("goalieColor")}
                                error={errors.goalieColor}
                                disabled={inProgress}
                                initValue={data?.formData.goalieColor ?? ""}
                                onChange={handleInputChange}
                                tipText={t("hexColorTip")}
                            />
                            <CInput
                                alwaysLTR
                                name="playerColor"
                                id="playerColor"
                                placeholder="#RRGGBB or #RRGGBBAA"
                                label={t("playerColor")}
                                error={errors.playerColor}
                                disabled={inProgress}
                                initValue={data?.formData.playerColor ?? ""}
                                onChange={handleInputChange}
                                tipText={t("hexColorTip")}
                            />
                        </div>
                    </div>

                    {/* SECTION: Relations */}
                    <div className="space-y-4 team-editor-section">
                        <h3 className="text-base font-semibold">{t("relations")}</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <ComboBox
                                name="currentLeagueId"
                                id="currentLeagueId"
                                label={t("currentLeague")}
                                error={errors.currentLeagueId}
                                isRequired={false}
                                disabled={inProgress}
                                initValue={leagueInitOption}
                                onChange={handleInputChange}
                                pagination={data?.lookups.leaguesList ?? null}
                                dropdownStrategy="inline"
                                tipText={t("currentLeagueTip")}
                            />
                            <ComboBox
                                name="homeStadiumId"
                                id="homeStadiumId"
                                label={t("homeStadium")}
                                error={errors.homeStadiumId}
                                isRequired={false}
                                disabled={inProgress}
                                initValue={stadiumInitOption}
                                onChange={handleInputChange}
                                pagination={data?.lookups.stadiumsList ?? null}
                                dropdownStrategy="inline"
                                tipText={t("homeStadiumTip")}
                            />
                        </div>
                    </div>

                    {/* SECTION: External IDs */}
                    <div className="space-y-4 team-editor-section">
                        <h3 className="text-base font-semibold">{t("identifiers")}</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <CInput
                                alwaysLTR
                                type="number"
                                name="externalNumericId"
                                id="externalNumericId"
                                placeholder={t("externalNumericIdPlaceholder")}
                                label={t("externalNumericId")}
                                error={errors.externalNumericId}
                                disabled={inProgress}
                                initValue={data?.formData.externalNumericId ?? ""}
                                onChange={handleInputChange}
                                tipText={t("externalNumericIdTip")}
                            />
                            <CInput
                                alwaysLTR
                                type="text"
                                name="mongoObjectId"
                                id="mongoObjectId"
                                placeholder={t("mongoObjectIdPlaceholder")}
                                label={t("mongoObjectId")}
                                error={errors.mongoObjectId}
                                disabled={inProgress}
                                initValue={data?.formData.mongoObjectId ?? ""}
                                onChange={handleInputChange}
                                tipText={t("mongoObjectIdTip")}
                            />
                            <CInput
                                alwaysLTR
                                type="text"
                                name="optaId"
                                id="optaId"
                                placeholder={t("optaIdPlaceholder")}
                                label={t("optaId")}
                                error={errors.optaId}
                                disabled={inProgress}
                                initValue={data?.formData.optaId ?? ""}
                                onChange={handleInputChange}
                                tipText={t("optaIdTip")}
                            />
                        </div>
                    </div>
                </form>
            </TabScope>
        </div>
    );
});

ManageTeamForm.displayName = "ManageTeamForm";
export default ManageTeamForm;



