"use client";
import {ForwardedRef, JSX, useCallback, useEffect, useState} from "react";
import {forwardRef, useMemo} from "react";
import HeroDesignPreview from "@/custom_components/admin/HomeSlider/HeroDesignPreview";
import {homeSliderWords} from "@/custom_utils/homeSliderAdmin";
import {CircleLoader} from "@nextjs-shared/shared";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import {TabScope} from "@nextjs-shared/shared";
import ComboBox from "@/custom_components/Form/ComboBox";

import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";

import type {FormPropsModel, FormRefModel, ServerSuccessModel, PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";

import type {
    ManageSlideData,
    ResOfManageSlideFormData,
    SaveSlideRequestModel,
    SlideListInTableModel,
    SlideActionTypeModel,
} from "@/custom_models/admin/slider/sliderModels";

import {useSaveSlideDataServices} from "@/custom_hooks/admin/slidesManagement/saveSlideDataServices";
import {CDateTimeRangeInput, Checkbox, CInput, isValidUUID} from "@nextjs-shared/shared";
import {sliderSlideImageKey} from "@/config/mediaUploadProcessesConfig";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

type Props = FormPropsModel<ManageSlideData, SlideListInTableModel>;

const emptySlideStateAction = (): SaveSlideRequestModel => ({
    slideId: "",
    sliderId: "",
    sortOrder: 0,
    isActive: true,

    visibleFrom: null,
    visibleTo: null,

    imageMediaId: "",
    imageUrl: "",

    title: generateEmptyMultiLangValueFromLanguages(languages),
    highlight: generateEmptyMultiLangValueFromLanguages(languages),
    actionLabel: generateEmptyMultiLangValueFromLanguages(languages),

    actionType: "NONE",
    postId: null,
    href: null,
    openInNewTab: false,

    throughDate: null,
});

const fetchSlideFormDataAction = async (
    sliderId?: string | null,
    slideId?: string
): Promise<ResOfManageSlideFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManageSlideFormData>, ManageSlideData>({
        path: "/api/admin/slides-management/data",
        method: "GET",
        body: {sliderId, slideId},
    });
    return res.success?.data ?? null;
};

const mapSlideServerToRequestAction = (
    server: ResOfManageSlideFormData | null
): SaveSlideRequestModel => ({
    ...emptySlideStateAction(),
    slideId: server?.formData.slideId ?? "",
    sliderId: server?.formData.sliderId ?? "",

    // image: media is chosen via dropzone; keep id only
    imageMediaId: server?.formData.image?.id ?? "",
    imageUrl: server?.formData.imageUrl ?? "",

    title: server?.formData.title ?? generateEmptyMultiLangValueFromLanguages(languages),
    highlight: server?.formData.highlight ?? generateEmptyMultiLangValueFromLanguages(languages),
    actionLabel: server?.formData.actionLabel ?? generateEmptyMultiLangValueFromLanguages(languages),

    sortOrder: server?.formData.sortOrder ?? 0,
    isActive: server?.formData.isActive ?? true,

    visibleFrom: server?.formData.visibleFrom ?? null,
    visibleTo: server?.formData.visibleTo ?? null,

    actionType: (server?.formData.actionType as SlideActionTypeModel) ?? "NONE",
    postId: server?.formData.postId ?? null,
    href: server?.formData.href ?? null,
    openInNewTab: server?.formData.openInNewTab ?? false,

    throughDate: server?.formData.throughDate ?? null,
});

/** Safe getter for SelectOption by id from PaginationModel.items */
function getOptionById(
    pagination?: PaginationModel | null,
    id?: string | null
): SelectOptionModel | null {
    if (!pagination || !id) return null;
    const maybe = (pagination as unknown as { data?: SelectOptionModel[] }).data;
    if (Array.isArray(maybe)) {
        return maybe.find((o) => o.id === id) ?? null;
    }
    return null;
}

/** Safe getter for SelectOption by id string from a static list (action types) */
function getActionTypeOption(
    pagination?: PaginationModel | null,
    value?: string | null
): SelectOptionModel | null {
    return getOptionById(pagination, value ?? undefined);
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

const ManageSlideForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {

        const fetcherActionMemo = useCallback(
            (id?: string) => fetchSlideFormDataAction(props.data?.sliderId ?? null, id),
            [props.data?.sliderId]
        );

        const selectIdActionMemo = useCallback(
            (d: ManageSlideData | undefined) => d?.slideId,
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
            ready,
            bodyData
        } = useModalEntityForm<
            SaveSlideRequestModel,
            ResOfManageSlideFormData,
            SlideListInTableModel,
            ManageSlideData
        >({
            ref,
            props,
            emptyStateAction: emptySlideStateAction,
            fetcherAction: fetcherActionMemo,
            toRequestAction: mapSlideServerToRequestAction,
            saveHookAction: useSaveSlideDataServices,
            selectIdAction: selectIdActionMemo,
        });

        const [selectedActionType, setSelectedActionType] = useState<string>("NONE");
        const [imageType, setImageType] = useState<"url" | "upload" | null>(null);

        useEffect(() => {
            setSelectedActionType(bodyData.actionType ?? "NONE");
        }, [bodyData.actionType]);

        useEffect(() => {
            if ((bodyData.imageUrl?.length ?? 0) > 0) {
                setImageType("url");
            } else if (isValidUUID(bodyData.imageMediaId)) {
                setImageType("upload");
            } else {
                setImageType(null);
            }
        }, [bodyData.imageUrl, bodyData.imageMediaId]);

        const initialSliderOption = useMemo<SelectOptionModel | null>(() => {
            return getOptionById(data?.lookups.slidersList, data?.formData.sliderId);
        }, [data?.lookups.slidersList, data?.formData.sliderId]);

        const initialActionTypeOption = useMemo<SelectOptionModel | null>(() => {
            return getActionTypeOption(data?.lookups.actionTypesList, data?.formData.actionType);
        }, [data?.lookups.actionTypesList, data?.formData.actionType]);

        const initialPostOption = useMemo<SelectOptionModel | null>(() => {
            return getOptionById(data?.lookups.postsList, data?.formData.postId ?? undefined);
        }, [data?.lookups.postsList, data?.formData.postId]);

        const homeDesign = !!props.data?.homeDesign;
        const heroWords = homeSliderWords(formLocale);
        const previewImage = bodyData.imageUrl || (bodyData.imageMediaId === data?.formData.image?.id ? data?.formData.image?.url || "" : "");

        if (!ready) {
            return <CircleLoader sizePx={64}/>;
        }

        return (
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                        {homeDesign && <><div className="hs-editor-preview"><HeroDesignPreview image={previewImage} title={bodyData.title} label={bodyData.actionLabel} linked={!!(bodyData.actionType === "POST" ? bodyData.postId : bodyData.actionType === "URL" ? bodyData.href : null)} lng={formLocale}/></div><p className="hs-editor-hint">{heroWords.fixed}</p></>}

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <Checkbox
                                t={t}
                                id="isActive"
                                name="isActive"
                                label={t("isActive")}
                                disabled={inProgress}
                                error={errors.isActive}
                                initialValue={Boolean(data?.formData.isActive)}
                                onChange={handleInputChange}
                            />
                        </div>

                        {!homeDesign && <>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <ComboBox
                                label={t("slider")}
                                name="sliderId"
                                id="sliderId"
                                isRequired={isRequired("sliderId")}
                                disabled={inProgress}
                                error={errors.sliderId}
                                placeholder={t("select")}
                                pagination={data?.lookups.slidersList}
                                initValue={initialSliderOption}
                                onChange={handleInputChange}
                            />
                        </div>

                        </>}
                        {homeDesign && <p className="hs-editor-hint">{heroWords.imageHint} {heroWords.uploadHint}</p>}
                        {/* Image source: media OR url */}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                            {(imageType == "upload" || !imageType) && (
                                <SingleFileDropzone
                                    initValue={data?.formData.image}
                                    processKey={sliderSlideImageKey}
                                    name="imageMediaId"
                                    label={t("image")}
                                    onChangeAction={handleInputChange}
                                    id="imageMediaId"
                                    error={errors.imageMediaId}
                                    allowedExtensions={["jpg", "jpeg", "png"]}
                                    allowedMimeTypes={["image/jpeg", "image/png"]}
                                    allowReplace
                                />
                            )}

                            {(imageType == "url" || !imageType) && (
                                <CInput
                                    alwaysLTR
                                    name="imageUrl"
                                    id="imageUrl"
                                    placeholder="https://cdn.example.com/slide.jpg"
                                    label={t("imageUrl")}
                                    error={errors.imageUrl}
                                    disabled={inProgress}
                                    initValue={data?.formData.imageUrl ?? ""}
                                    onChange={handleInputChange}
                                />
                            )}

                        </div>

                        {/* Multi-lang content */}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <CMultiLangInput
                                name="title"
                                id="title"
                                placeholder={homeDesign ? heroWords.description : t("slideTitle")}
                                label={homeDesign ? heroWords.description : t("title")}
                                error={errors.title}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.title}
                                onChange={handleInputChange}
                                isRequired={isRequired("title")}
                            />
                            {!homeDesign && (
                            <CMultiLangInput
                                name="highlight"
                                id="highlight"
                                placeholder={t("slideHighlight")}
                                label={t("highlight")}
                                error={errors.highlight}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.highlight}
                                onChange={handleInputChange}
                            />
                            )}
                        </div>

                        {homeDesign && <p className="hs-editor-hint">{heroWords.buttonHint}</p>}
                        <CMultiLangInput
                            name="actionLabel"
                            id="actionLabel"
                            placeholder={t("actionLabel")}
                            label={t("actionLabel")}
                            error={errors.actionLabel}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={data?.formData.actionLabel}
                            onChange={handleInputChange}
                        />

                        <ComboBox
                            label={t("actionType")}
                            name="actionType"
                            id="actionType"
                            isRequired={isRequired("actionType")}
                            disabled={inProgress}
                            error={errors.actionType}
                            placeholder={t("select")}
                            pagination={data?.lookups.actionTypesList}
                            initValue={initialActionTypeOption}
                            onChange={handleInputChange}
                        />

                        {selectedActionType === "POST" && (
                            <ComboBox
                                label={t("post")}
                                name="postId"
                                id="postId"
                                isRequired={true}
                                disabled={inProgress}
                                error={errors.postId}
                                placeholder={t("select")}
                                pagination={data?.lookups.postsList}
                                initValue={initialPostOption}
                                onChange={handleInputChange}
                            />
                        )}

                        {selectedActionType === "URL" && (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <CInput
                                    alwaysLTR
                                    name="href"
                                    id="href"
                                    placeholder="https://example.com"
                                    label={t("href")}
                                    error={errors.href}
                                    disabled={inProgress}
                                    initValue={data?.formData.href ?? ""}
                                    onChange={handleInputChange}
                                    isRequired={true}
                                />
                                <Checkbox
                                    t={t}
                                    id="openInNewTab"
                                    name="openInNewTab"
                                    label={t("openInNewTab")}
                                    disabled={inProgress}
                                    error={errors.openInNewTab}
                                    initialValue={Boolean(data?.formData.openInNewTab)}
                                    onChange={handleInputChange}
                                />
                            </div>
                        )}

                        {homeDesign && <p className="hs-editor-hint">{heroWords.orderHint}</p>}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <CInput
                                alwaysLTR
                                type="number"
                                name="sortOrder"
                                id="sortOrder"
                                placeholder="0"
                                label={t("sortOrder")}
                                error={errors.sortOrder}
                                disabled={inProgress}
                                initValue={String(data?.formData.sortOrder ?? 0)}
                                onChange={handleInputChange}
                                isRequired={isRequired("sortOrder")}
                            />

                            <div className="md:col-span-2">
                                <CDateTimeRangeInput
                                    t={t}
                                    nameStart="visibleFrom"
                                    nameEnd="visibleTo"
                                    labelStart={t("visibleFrom")}
                                    labelEnd={t("visibleTo")}
                                    placeholderStart=""
                                    placeholderEnd=""
                                    errorStart={errors.visibleFrom}
                                    errorEnd={errors.visibleTo}
                                    disabledStart={inProgress}
                                    disabledEnd={inProgress}
                                    onChange={handleInputChange}
                                    isRequiredStart={false}
                                    isRequiredEnd={false}
                                    initValueStart={data?.formData.visibleFrom ?? null}
                                    initValueEnd={data?.formData.visibleTo ?? null}
                                />
                            </div>
                        </div>
                    </form>
                </TabScope>
            </div>
        );
    }
);

ManageSlideForm.displayName = "ManageSlideForm";
export default ManageSlideForm;



