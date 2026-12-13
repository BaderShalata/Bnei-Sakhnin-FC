"use client";
import {useTranslation} from "@/app/i18n/client_translation";
import {postText} from "@/custom_utils/postsAdmin";
import {videoCategoryWords} from "@/custom_utils/videoCategories";
import {ForwardedRef, JSX} from "react";
import React, {forwardRef, useMemo} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {ManageMatchHighlightData, ResOfManageMatchHighlightFormData, SaveMatchHighlightRequestModel, MatchHighlightListInTableModel, } from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import {TabScope} from "@nextjs-shared/shared";
import {
    useSaveMatchHighlightDataServices
} from "@/custom_hooks/admin/matchHighlightManagement/saveMatchHighlightDataServices";
import ComboBox from "@/custom_components/Form/ComboBox";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import type {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import {CDateTimeInput, Checkbox, CInput, CTextArea} from "@nextjs-shared/shared";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

/* مفاتيح عمليات الرفع (أضِفها لـ mediaUploadProcessesConfig) */
const coverProcessKey = "matchHighlightCoverMediaKey";
const videoProcessKey = "matchHighlightVideoMediaKey";

type Props = FormPropsModel<ManageMatchHighlightData, MatchHighlightListInTableModel>;

/** Creates an empty request state */
const emptyStateAction = (): SaveMatchHighlightRequestModel => ({
    highlightId: "",

    title: generateEmptyMultiLangValueFromLanguages(languages),
    highlight: generateEmptyMultiLangValueFromLanguages(languages),
    slug: generateEmptyMultiLangValueFromLanguages(languages),

    slugKey: "",

    visibility: "PUBLIC",
    isFeatured: false,
    pinnedOrder: null,

    coverMediaId: null,

    videoSource: "YOUTUBE",
    youtubeUrl: "",
    facebookUrl: "",
    categoryId: null,
    videoMediaId: null,

    eventDate: null,
    publishedAt: null,
    durationSeconds: null,

    postId: null,
});

/** Fetches form data/lookups from server */
const fetchFormDataAction = async (highlightId?: string): Promise<ResOfManageMatchHighlightFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManageMatchHighlightFormData>, ManageMatchHighlightData>({
        path: "/api/admin/match-highlight-management/data",
        method: "GET",
        body: {highlightId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapServerToRequestAction = (
    server: ResOfManageMatchHighlightFormData | null,
): SaveMatchHighlightRequestModel => ({
    ...emptyStateAction(),
    highlightId: server?.formData.highlightId ?? "",

    title: server?.formData.title ?? generateEmptyMultiLangValueFromLanguages(languages),
    highlight: server?.formData.highlight ?? generateEmptyMultiLangValueFromLanguages(languages),
    slug: server?.formData.slug ?? generateEmptyMultiLangValueFromLanguages(languages),

    slugKey: server?.formData.slugKey ?? "",

    visibility: server?.formData.visibility ?? "PUBLIC",
    isFeatured: server?.formData.isFeatured ?? false,
    pinnedOrder: server?.formData.pinnedOrder ?? null,

    coverMediaId: server?.formData.coverMediaId ?? null,

    videoSource: (server?.formData.videoSource) ?? "YOUTUBE",
    youtubeUrl: server?.formData.youtubeUrl ?? "",
    facebookUrl: server?.formData.facebookUrl ?? "",
    categoryId: server?.formData.categoryId ?? null,
    videoMediaId: server?.formData.videoMediaId ?? null,

    eventDate: server?.formData.eventDate ?? null,
    publishedAt: server?.formData.publishedAt ?? null,
    durationSeconds: (server?.formData as unknown as { durationSeconds?: number | null })?.durationSeconds ?? null,

    postId: server?.formData.postId ?? null,
});

/** Find SelectOptionModel in PaginationModel by id */
const findOptionById = (pm?: PaginationModel | null, id?: string | null): SelectOptionModel | null => {
    if (!pm || !pm.data || !Array.isArray(pm.data) || !id) return null;
    return pm.data.find((opt: SelectOptionModel): boolean => opt.id === id) ?? null;
};

const ManageMatchHighlightForm = forwardRef<FormRefModel, Props>(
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
            setBodyData,
            ready,
        } = useModalEntityForm<
            SaveMatchHighlightRequestModel,
            ResOfManageMatchHighlightFormData,
            MatchHighlightListInTableModel,
            ManageMatchHighlightData
        >({
            ref,
            props,
            emptyStateAction,
            fetcherAction: fetchFormDataAction,
            toRequestAction: mapServerToRequestAction,
            saveHookAction: useSaveMatchHighlightDataServices,
            selectIdAction: (d: ManageMatchHighlightData | undefined) => d?.highlightId,
        });

        const {currentLng} = useTranslation();
        const cw = videoCategoryWords(currentLng);
        // init options
        const visibilityInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.visibilitiesList ?? null, data?.formData.visibility ?? null),
            [data?.lookups.visibilitiesList, data?.formData.visibility],
        );

        const videoSourceInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.videoSourcesList ?? null, data?.formData.videoSource as string),
            [data?.lookups.videoSourcesList, data?.formData.videoSource],
        );

        if (!ready) return <CircleLoader sizePx={64}/>;

        return (
            <div className="p-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-8" onSubmit={onSubmit}>
                        {/* SECTION: i18n content */}
                        <div className="space-y-4">
                            <h3 className="text-base font-semibold">{t("mainContent")}</h3>

                            <CMultiLangInput
                                name="title"
                                id="title"
                                placeholder={t("matchHighlightTitlePlaceholder")}
                                label={t("title")}
                                error={errors.title}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.title}
                                onChange={handleInputChange}
                                isRequired={isRequired("title")}
                                tipText={t("titleTip")}
                            />

                            <CTextArea
                                t={t}
                                languages={languages}
                                name="highlight"
                                id="highlight"
                                placeholder={t("matchHighlightTaglinePlaceholder")}
                                label={t("highlight")}
                                error={errors.highlight}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.highlight}
                                onChange={handleInputChange}
                                isRequired={false}
                                tipText={t("highlightTip")}
                            />
                        </div>

                        <label className="flex flex-col gap-2">
                            <span>{cw.category}</span>
                            <select className="rounded-lg border p-3 bg-transparent" value={bodyData.categoryId ?? ""} disabled={inProgress} onChange={e=>setBodyData({...bodyData,categoryId:e.target.value || null})}>
                                <option value="">{cw.none}</option>
                                {data?.lookups.categories?.map(c=><option key={c.id} value={c.id}>{postText(c.name,currentLng)}</option>)}
                            </select>
                            {errors.categoryId && <span role="alert">{String(errors.categoryId.message ?? "")}</span>}
                        </label>
                        {/* SECTION: Slugs */}
                        <div className="space-y-4">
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
                                    placeholder={t("matchHighlightSlugPlaceholder")}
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

                        {/* SECTION: Status & basics */}
                        <div className="space-y-4">
                            <h3 className="text-base font-semibold">{t("basics")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
                            </div>
                        </div>

                        {/* SECTION: Media */}
                        <div className="space-y-4">
                            <h3 className="text-base font-semibold">{t("media")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <SingleFileDropzone
                                    processKey={coverProcessKey}
                                    name="coverMediaId"
                                    id="coverMediaId"
                                    label={t("coverMedia")}
                                    error={errors.coverMediaId}
                                    disabled={inProgress}
                                    initValue={data?.formData.coverMedia ?? null}
                                    onChangeAction={handleInputChange}
                                    tipText={t("coverMediaTip")}
                                />

                                <ComboBox
                                    name="videoSource"
                                    id="videoSource"
                                    label={t("videoSource")}
                                    error={errors.videoSource}
                                    isRequired={isRequired("videoSource")}
                                    disabled={inProgress}
                                    initValue={videoSourceInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.videoSourcesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("videoSourceTip")}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {bodyData.videoSource === "YOUTUBE" && <CInput
                                    alwaysLTR
                                    type="text"
                                    name="youtubeUrl"
                                    id="youtubeUrl"
                                    placeholder={t("youtubeUrlPlaceholder")}
                                    label={t("youtubeUrl")}
                                    error={errors.youtubeUrl}
                                    disabled={inProgress || bodyData.videoSource !== "YOUTUBE"}
                                    initValue={data?.formData.youtubeUrl ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("youtubeUrlTip")}
                                />}

                                {bodyData.videoSource === "FACEBOOK" && <CInput
                                    alwaysLTR type="url" name="facebookUrl" id="facebookUrl"
                                    label={cw.facebook} placeholder="https://www.facebook.com/…/videos/…"
                                    disabled={inProgress} initValue={data?.formData.facebookUrl ?? ""}
                                    error={errors.facebookUrl ? {...errors.facebookUrl,message:cw.invalidFacebook} : undefined}
                                    onChange={handleInputChange} isRequired tipText={cw.facebookHint}
                                />}
                                {bodyData.videoSource === "MEDIA" && <SingleFileDropzone
                                    processKey={videoProcessKey}
                                    name="videoMediaId"
                                    id="videoMediaId"
                                    label={t("videoMedia")}
                                    error={errors.videoMediaId}
                                    disabled={inProgress || bodyData.videoSource !== "MEDIA"}
                                    initValue={null}
                                    onChangeAction={handleInputChange}
                                    tipText={t("videoMediaTip")}
                                />}
                            </div>
                        </div>

                        {/* SECTION: Timing */}
                        <div className="space-y-4">
                            <h3 className="text-base font-semibold">{t("publishScheduling")}</h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <CDateTimeInput
                                    t={t}
                                    name="eventDate"
                                    id="eventDate"
                                    placeholder={t("eventDatePlaceholder")}
                                    label={t("eventDate")}
                                    error={errors.eventDate}
                                    disabled={inProgress}
                                    initValue={data?.formData.eventDate ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("eventDateTip")}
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

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="durationSeconds"
                                    id="durationSeconds"
                                    placeholder={t("durationSecondsPlaceholder")}
                                    label={t("durationSeconds")}
                                    error={errors.durationSeconds}
                                    disabled={inProgress}
                                    initValue={data?.formData.durationSeconds ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("durationSecondsTip")}
                                />
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="postId"
                                    id="postId"
                                    placeholder={t("postIdPlaceholder")}
                                    label={t("postId")}
                                    error={errors.postId}
                                    disabled={inProgress}
                                    initValue={data?.formData.postId ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("optionalPostLinkTip")}
                                />
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="viewsCount"
                                    id="viewsCount"
                                    placeholder={t("viewsCount")}
                                    label={t("viewsCount")}
                                    error={undefined}
                                    disabled
                                    initValue={data?.formData.viewsCount}
                                    onChange={handleInputChange}
                                    tipText={t("viewsCountTip")}
                                />
                            </div>
                        </div>
                    </form>
                </TabScope>
            </div>
        );
    },
);

ManageMatchHighlightForm.displayName = "ManageMatchHighlightForm";
export default ManageMatchHighlightForm;



