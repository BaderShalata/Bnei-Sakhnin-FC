"use client";
import {ForwardedRef, JSX} from "react";
import React, {forwardRef, useMemo, useRef, useState, type ChangeEvent} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {ManagePostData, ResOfManagePostFormData, SavePostRequestModel, PostListInTableModel, } from "@/custom_models/admin/post/postModels";
import {TabScope} from "@nextjs-shared/shared";
import {useSavePostDataServices} from "@/custom_hooks/admin/postManagement/savePostDataServices";

/* Required components */
import ComboBox from "@/custom_components/Form/ComboBox";
import MarkdownTextArea from "@/custom_components/Form/MarkdownTextArea";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import type {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import {CDateTimeInput, Checkbox, CInput, CTextArea} from "@nextjs-shared/shared";
import {markdownImageAttachmentKey, postHeroImageKey} from "@/config/mediaUploadProcessesConfig";
import {getUserToken} from "@/custom_services/auth/userTokenServices";
import {markdownGroups} from "@/config/form/markdownGroupsConfig";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

import PostEditorSection from "./PostEditorSection";
import {postsWords,postText} from "@/custom_utils/postsAdmin";
import "./postsAdmin.css";

type Props = FormPropsModel<ManagePostData, PostListInTableModel>;

/** Creates an empty request state */
const emptyPostStateAction = (): SavePostRequestModel => ({
    postId: "",

    type: "",
    status: "",
    visibility: "",

    isFeatured: false,
    pinnedOrder: null,

    title: generateEmptyMultiLangValueFromLanguages(languages),
    summary: generateEmptyMultiLangValueFromLanguages(languages),
    content: generateEmptyMultiLangValueFromLanguages(languages),
    slug: generateEmptyMultiLangValueFromLanguages(languages),

    slugKey: "",

    heroImageMediaId: null,
    heroImageUrl: "",

    authorUserId: null,
    authorName: "",

    sourceName: "",
    sourceUrl: "",

    metaTitle: generateEmptyMultiLangValueFromLanguages(languages),
    metaDescription: generateEmptyMultiLangValueFromLanguages(languages),

    publishedAt: null,
    scheduledAt: null,

    categoryId: null,
    readingTimeMin: null,

    matchId: null,
});

/** Fetches form data/lookups from server */
const fetchPostFormDataAction = async (
    postId?: string,
): Promise<ResOfManagePostFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManagePostFormData>, ManagePostData>({
        path: "/api/admin/post-management/data",
        method: "GET",
        body: {postId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapPostServerToRequestAction = (
    server: ResOfManagePostFormData | null,
): SavePostRequestModel => ({
    ...emptyPostStateAction(),
    postId: server?.formData.postId ?? "",

    type: server?.formData.type ?? "NEWS",
    status: server?.formData.status ?? "DRAFT",
    visibility: server?.formData.visibility ?? "PUBLIC",

    isFeatured: server?.formData.isFeatured ?? false,
    pinnedOrder: server?.formData.pinnedOrder ?? null,

    title: server?.formData.title ?? generateEmptyMultiLangValueFromLanguages(languages),
    summary: server?.formData.summary ?? generateEmptyMultiLangValueFromLanguages(languages),
    content: server?.formData.content ?? generateEmptyMultiLangValueFromLanguages(languages),
    slug: server?.formData.slug ?? generateEmptyMultiLangValueFromLanguages(languages),

    slugKey: server?.formData.slugKey ?? "",

    heroImageMediaId: server?.formData.heroImageMediaId ?? null,
    heroImageUrl: server?.formData.heroImageUrl ?? "",

    authorUserId: server?.formData.authorUserId ?? null,
    authorName: server?.formData.authorName ?? "",

    sourceName: server?.formData.sourceName ?? "",
    sourceUrl: server?.formData.sourceUrl ?? "",

    metaTitle: server?.formData.metaTitle ?? generateEmptyMultiLangValueFromLanguages(languages),
    metaDescription: server?.formData.metaDescription ?? generateEmptyMultiLangValueFromLanguages(languages),

    publishedAt: server?.formData.publishedAt ?? null,
    scheduledAt: server?.formData.scheduledAt ?? null,

    categoryId: server?.formData.categoryId ?? null,

    // Response carries number | null; request accepts string | number | null
    readingTimeMin: server?.formData.readingTimeMin ?? null,

    matchId: server?.formData.matchId ?? null,
});

/** Find SelectOptionModel in PaginationModel by id */
const findOptionById = (pm?: PaginationModel | null, id?: string | null): SelectOptionModel | null => {
    if (!pm || !pm.data || !Array.isArray(pm.data) || !id) return null;
    return pm.data.find((opt: SelectOptionModel): boolean => opt.id === id) ?? null;
};

const ManagePostForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const {
            t,
            bodyData,
            inProgress,
            setInProgress,
            setBodyData,
            errors,
            onSubmit,
            isRequired,
            formLocale,
            toggle,
            handleInputChange,
            data,
            ready,
        } = useModalEntityForm<
            SavePostRequestModel,
            ResOfManagePostFormData,
            PostListInTableModel,
            ManagePostData
        >({
            ref,
            props,
            emptyStateAction: emptyPostStateAction,
            fetcherAction: fetchPostFormDataAction,
            toRequestAction: mapPostServerToRequestAction,
            saveHookAction: useSavePostDataServices,
            selectIdAction: (d: ManagePostData | undefined) => d?.postId,
        });

        const photoInput = useRef<HTMLInputElement>(null);
        const [uploadMessage, setUploadMessage] = useState("");
        const [uploadedContent, setUploadedContent] = useState<{postId: SavePostRequestModel["postId"]; content: SavePostRequestModel["content"]}>();
        const photoWords = formLocale === "heb"
            ? {choose: "העלאת כמה תמונות", uploading: "מעלה תמונות…", added: "תמונות נוספו", failed: "העלאה נכשלה"}
            : formLocale === "eng"
                ? {choose: "Upload multiple photos", uploading: "Uploading photos…", added: "Photos added", failed: "Upload failed"}
                : {choose: "رفع عدة صور", uploading: "جاري رفع الصور…", added: "تم إدراج الصور", failed: "تعذّر رفع"};

        async function uploadPostPhotos(event: ChangeEvent<HTMLInputElement>) {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (!files.length || inProgress) return;

            const editor = event.currentTarget.form?.querySelector<HTMLTextAreaElement>('textarea[name="content"]');
            if (!editor) return;
            const {selectionStart, value} = editor;
            const markdown: string[] = [];
            const failures: string[] = [];
            setInProgress(true);
            setUploadMessage(photoWords.uploading);
            try {
                const token = await getUserToken();
                for (const file of files) {
                    try {
                        const form = new FormData();
                        form.append("file", file);
                        const response = await fetch("/api/media/upload", {
                            method: "POST",
                            headers: {ProcessKey: markdownImageAttachmentKey, Authorization: token ?? ""},
                            body: form,
                        });
                        const result = await response.json();
                        const imageUrl = result.success?.data?.imageUrl;
                        if (!response.ok || typeof imageUrl !== "string" || !imageUrl) throw new Error("Upload failed");
                        markdown.push("![](<" + imageUrl + ">)");
                    } catch {
                        failures.push(file.name);
                    }
                }
                if (markdown.length) {
                    const insertion = "\n\n" + markdown.join("\n\n") + "\n\n";
                    const content = {
                        ...bodyData.content,
                        [formLocale]: value.slice(0, selectionStart) + insertion + value.slice(selectionStart),
                    };
                    setBodyData({...bodyData, content});
                    setUploadedContent({postId: bodyData.postId, content});
                }
                setUploadMessage([
                    markdown.length ? photoWords.added + " (" + markdown.length + ")" : "",
                    failures.length ? photoWords.failed + ": " + failures.join(", ") : "",
                ].filter(Boolean).join(" · "));
            } catch {
                setUploadMessage(photoWords.failed);
            } finally {
                setInProgress(false);
            }
        }

        /** Resolve ComboBox init options */
        const typeInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.postTypesList ?? null, data?.formData.type ?? null),
            [data?.lookups.postTypesList, data?.formData.type],
        );
        const statusInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.postStatusesList ?? null, data?.formData.status ?? null),
            [data?.lookups.postStatusesList, data?.formData.status],
        );
        const visibilityInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.postVisibilitiesList ?? null, data?.formData.visibility ?? null),
            [data?.lookups.postVisibilitiesList, data?.formData.visibility],
        );
        const categoryInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.categoriesList ?? null, data?.formData.categoryId ?? null),
            [data?.lookups.categoriesList, data?.formData.categoryId],
        );

        const matchInitOption: SelectOptionModel | null = useMemo<SelectOptionModel | null>(
            (): SelectOptionModel | null => findOptionById(data?.lookups.matchesList ?? null, data?.formData.matchId ?? null),
            [data?.lookups.matchesList, data?.formData.matchId],
        );

        const w=postsWords(formLocale);
        const hasErrors=(fields:string[])=>fields.some(key=>!!(errors as Record<string,unknown>)[key]);
        const previewImage=bodyData.heroImageMediaId===data?.formData.heroImageMediaId ? data?.formData.heroImage?.url || bodyData.heroImageUrl : bodyData.heroImageUrl;

        if (!ready) return <CircleLoader sizePx={64}/>;

        return (
            <div className="p-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-8" onSubmit={onSubmit}>
                        <p className="pa-editor-intro">{w.editorHint}</p>
                        <PostEditorSection title={w.preview} initialOpen={false}>
                            <div className="pa-editor-preview" dir={formLocale==="eng"?"ltr":"rtl"}>
                                <div className="pa-image">{previewImage?<img src={previewImage} alt="" onError={e=>{e.currentTarget.style.display="none";}}/>:w.noImage}</div>
                                <div className="pa-editor-preview-body"><h3>{postText(bodyData.title,formLocale)||w.untitled}</h3><p>{postText(bodyData.summary,formLocale)||w.noSummary}</p></div>
                            </div>
                        </PostEditorSection>
                        <PostEditorSection title={t("mainContent")} hasError={hasErrors(["title", "summary", "content"])}>

                            <CMultiLangInput
                                name="title"
                                id="title"
                                placeholder={t("postTitlePlaceholder")}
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
                                name="summary"
                                id="summary"
                                placeholder={t("postSummaryPlaceholder")}
                                label={t("summary")}
                                error={errors.summary}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.summary}
                                isRequired={isRequired("summary")}
                                onChange={handleInputChange}
                                tipText={t("summaryTip")}
                            />

                            <div className="flex flex-wrap items-center gap-3">
                                <button type="button" className="pa-btn" disabled={inProgress}
                                    onClick={() => photoInput.current?.click()}>{photoWords.choose}</button>
                                <input ref={photoInput} type="file" accept="image/*" multiple hidden
                                    disabled={inProgress} onChange={uploadPostPhotos}/>
                                <span role="status">{uploadMessage}</span>
                            </div>
                            <MarkdownTextArea
                                name="content"
                                id="content"
                                placeholder={t("postContentPlaceholder")}
                                label={t("content")}
                                error={errors.content}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={uploadedContent && uploadedContent.postId === bodyData.postId ? uploadedContent.content : data?.formData.content}
                                isRequired={isRequired("content")}
                                handleInputChange={handleInputChange}
                                tipText={t("contentTip")}
                                markdownGroups={markdownGroups}
                            />
                        </PostEditorSection>

                        <PostEditorSection title={t("media")} hasError={hasErrors(["heroImageMediaId", "heroImageUrl"])}>
                            <p className="pa-editor-hint">{w.imageHint}</p>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <SingleFileDropzone
                                    processKey={postHeroImageKey}
                                    name="heroImageMediaId"
                                    id="heroImageMediaId"
                                    label={t("heroImageMedia")}
                                    error={errors.heroImageMediaId}
                                    disabled={inProgress}
                                    initValue={data?.formData.heroImage ?? null}
                                    onChangeAction={handleInputChange}
                                    tipText={t("heroImageMediaTip")}
                                />
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="heroImageUrl"
                                    id="heroImageUrl"
                                    placeholder={t("heroImageUrlPlaceholder")}
                                    label={t("heroImageUrl")}
                                    error={errors.heroImageUrl}
                                    disabled={inProgress}
                                    initValue={data?.formData.heroImageUrl ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("heroImageUrlTip")}
                                />
                            </div>
                        </PostEditorSection>

                        <PostEditorSection title={t("basics")} hasError={hasErrors(["type", "status", "visibility", "isFeatured", "pinnedOrder", "categoryId"])}>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <ComboBox
                                    name="type"
                                    id="type"
                                    label={t("type")}
                                    error={errors.type}
                                    isRequired={isRequired("type")}
                                    disabled={inProgress}
                                    initValue={typeInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.postTypesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("typeTip")}
                                />
                                <ComboBox
                                    name="status"
                                    id="status"
                                    label={t("status")}
                                    error={errors.status}
                                    isRequired={isRequired("status")}
                                    disabled={inProgress}
                                    initValue={statusInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.postStatusesList ?? null}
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
                                    pagination={data?.lookups.postVisibilitiesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("visibilityTip")}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
                                <ComboBox
                                    name="categoryId"
                                    id="categoryId"
                                    label={t("category")}
                                    error={errors.categoryId}
                                    disabled={inProgress}
                                    initValue={categoryInitOption}
                                    onChange={handleInputChange}
                                    pagination={data?.lookups.categoriesList ?? null}
                                    dropdownStrategy="inline"
                                    tipText={t("categoryTip")}
                                />
                            </div>
                        </PostEditorSection>

                        <PostEditorSection title={t("publishScheduling")} hasError={hasErrors(["publishedAt", "scheduledAt"])}>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                                <CDateTimeInput
                                    t={t}
                                    name="scheduledAt"
                                    id="scheduledAt"
                                    placeholder={t("scheduledAtPlaceholder")}
                                    label={t("scheduledAt")}
                                    error={errors.scheduledAt}
                                    disabled={inProgress}
                                    initValue={data?.formData.scheduledAt ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("scheduledAtTip")}
                                />
                            </div>
                        </PostEditorSection>

                        <PostEditorSection title={t("matchLink")} hasError={hasErrors(["matchId"])} initialOpen={false}>
                            <ComboBox
                                name="matchId"
                                id="matchId"
                                label={t("match")}
                                error={errors.matchId}
                                disabled={inProgress}
                                initValue={matchInitOption}
                                onChange={handleInputChange}
                                pagination={data?.lookups.matchesList ?? null}
                                dropdownStrategy="inline"
                                tipText={t("linkMatchWithPostTip")}
                            />
                        </PostEditorSection>

                        <PostEditorSection title={t("titlesAndSlugs")} hasError={hasErrors(["slugKey", "slug"])} initialOpen={false}>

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
                                    placeholder={t("postSlugPlaceholder")}
                                    label={t("slug")}
                                    error={errors.slug}
                                    disabled={inProgress}
                                    formLocale={formLocale}
                                    toggleLocale={toggle}
                                    initValue={data?.formData.slug}
                                    onChange={handleInputChange}
                                    isRequired={isRequired("slug")}
                                    tipText={t("slugTip")}
                                />
                            </div>
                        </PostEditorSection>

                        <PostEditorSection title={t("authorAndSource")} hasError={hasErrors(["authorUserId", "authorName", "sourceName", "sourceUrl"])} initialOpen={false}>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="authorUserId"
                                    id="authorUserId"
                                    placeholder={t("authorUserIdPlaceholder")}
                                    label={t("authorUserId")}
                                    error={errors.authorUserId}
                                    disabled={inProgress}
                                    initValue={data?.formData.authorUserId ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("authorUserIdTip")}
                                />
                                <CInput
                                    type="text"
                                    name="authorName"
                                    id="authorName"
                                    placeholder={t("authorNamePlaceholder")}
                                    label={t("authorName")}
                                    error={errors.authorName}
                                    disabled={inProgress}
                                    initValue={data?.formData.authorName ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("authorNameTip")}
                                />
                                <CInput
                                    type="text"
                                    name="sourceName"
                                    id="sourceName"
                                    placeholder={t("sourceNamePlaceholder")}
                                    label={t("sourceName")}
                                    error={errors.sourceName}
                                    disabled={inProgress}
                                    initValue={data?.formData.sourceName ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("sourceNameTip")}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="sourceUrl"
                                    id="sourceUrl"
                                    placeholder={t("sourceUrlPlaceholder")}
                                    label={t("sourceUrl")}
                                    error={errors.sourceUrl}
                                    disabled={inProgress}
                                    initValue={data?.formData.sourceUrl ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("sourceUrlTip")}
                                />
                            </div>
                        </PostEditorSection>

                        <PostEditorSection title={t("seoSection")} hasError={hasErrors(["metaTitle", "metaDescription"])} initialOpen={false}>

                            <CMultiLangInput
                                name="metaTitle"
                                id="metaTitle"
                                placeholder={t("metaTitlePlaceholder")}
                                label={t("metaTitle")}
                                error={errors.metaTitle}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.metaTitle}
                                onChange={handleInputChange}
                                isRequired={isRequired("metaTitle")}
                                tipText={t("metaTitleTip")}
                            />
                            <CMultiLangInput
                                name="metaDescription"
                                id="metaDescription"
                                placeholder={t("metaDescriptionPlaceholder")}
                                label={t("metaDescription")}
                                error={errors.metaDescription}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.metaDescription}
                                onChange={handleInputChange}
                                isRequired={isRequired("metaDescription")}
                                tipText={t("metaDescriptionTip")}
                            />
                        </PostEditorSection>

                        <PostEditorSection title={t("analytics")} hasError={hasErrors(["readingTimeMin"])} initialOpen={false}>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <CInput
                                    alwaysLTR
                                    type="number"
                                    name="readingTimeMin"
                                    id="readingTimeMin"
                                    placeholder={t("readingTimeMinPlaceholder")}
                                    label={t("readingTimeMin")}
                                    error={errors.readingTimeMin}
                                    disabled={inProgress}
                                    initValue={data?.formData.readingTimeMin ?? ""}
                                    onChange={handleInputChange}
                                    tipText={t("readingTimeMinTip")}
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
                        </PostEditorSection>
                    </form>
                </TabScope>
            </div>
        );
    },
);

ManagePostForm.displayName = "ManagePostForm";
export default ManagePostForm;



