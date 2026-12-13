"use client";
import type {ForwardedRef, JSX} from "react";
import {forwardRef} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {CInput} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import type {
    ManagePostCategoryData,
    ResOfManagePostCategoryFormData,
    SavePostCategoryRequestModel,
    PostCategoryListInTableModel,
} from "@/custom_models/admin/postCategory/postCategoryModels";
import {TabScope} from "@nextjs-shared/shared";
import {
    useSavePostCategoryDataServices
} from "@/custom_hooks/admin/postCategoryManagement/savePostCategoryDataServices";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

import {categoryWords} from "@/custom_utils/categoriesAdmin";
import {postText} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/postManagement/postsAdmin.css";
import "./categoriesAdmin.css";

type Props = FormPropsModel<ManagePostCategoryData, PostCategoryListInTableModel>;

/** Creates an empty request state */
const emptyPostCategoryStateAction = (): SavePostCategoryRequestModel => ({
    categoryId: "",
    key: "",
    name: generateEmptyMultiLangValueFromLanguages(languages),
    description: generateEmptyMultiLangValueFromLanguages(languages),
});

/** Fetches form data/lookups from server */
const fetchPostCategoryFormDataAction = async (
    categoryId?: string,
): Promise<ResOfManagePostCategoryFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManagePostCategoryFormData>, ManagePostCategoryData>({
        path: "/api/admin/post-category-management/data",
        method: "GET",
        body: {categoryId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapPostCategoryServerToRequestAction = (
    server: ResOfManagePostCategoryFormData | null,
): SavePostCategoryRequestModel => ({
    ...emptyPostCategoryStateAction(),
    categoryId: server?.formData.categoryId ?? "",
    key: server?.formData.key ?? "",
    name: server?.formData.name ?? generateEmptyMultiLangValueFromLanguages(languages),
    description: server?.formData.description ?? generateEmptyMultiLangValueFromLanguages(languages),
});

const ManagePostCategoryForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const {
            t,
            bodyData,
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
            SavePostCategoryRequestModel,
            ResOfManagePostCategoryFormData,
            PostCategoryListInTableModel,
            ManagePostCategoryData
        >({
            ref,
            props,
            emptyStateAction: emptyPostCategoryStateAction,
            fetcherAction: fetchPostCategoryFormDataAction,
            toRequestAction: mapPostCategoryServerToRequestAction,
            saveHookAction: useSavePostCategoryDataServices,
            selectIdAction: (d: ManagePostCategoryData | undefined) => d?.categoryId,
        });

        const w=categoryWords(formLocale);
        if (!ready) {
            return <CircleLoader sizePx={64}/>;
        }

        return (
            <div className="ca-editor">
                <p className="pa-editor-intro">{w.hint}</p>
                <div className="ca-preview" dir={formLocale==="eng"?"ltr":"rtl"}>
                    <code dir="ltr">{bodyData.key||"team-news"}</code>
                    <h3>{postText(bodyData.name,formLocale)||w.add}</h3>
                    <p>{postText(bodyData.description,formLocale)||w.noDescription}</p>
                </div>
                <TabScope loop>
                    <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="w-full">
                                <CInput
                                    alwaysLTR
                                    type="text"
                                    name="key"
                                    id="key"
                                    placeholder={t("postCategoryKeyPlaceholder")}
                                    label={t("key")}
                                    error={errors.key}
                                    disabled={inProgress}
                                    initValue={data?.formData.key}
                                    onChange={handleInputChange}
                                    isRequired={isRequired("key")}
                                />
                            </div>
                        </div>

                        <div className="w-full">
                            <CMultiLangInput
                                name="name"
                                id="name"
                                placeholder={t("postCategoryNamePlaceholder")}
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

                        <div className="w-full">
                            <CMultiLangInput
                                name="description"
                                id="description"
                                placeholder={t("postCategoryDescriptionPlaceholder")}
                                label={t("description")}
                                error={errors.description}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.description}
                                onChange={handleInputChange}
                                isRequired={isRequired("description")}
                            />
                        </div>
                    </form>
                </TabScope>
            </div>
        );
    },
);

ManagePostCategoryForm.displayName = "ManagePostCategoryForm";
export default ManagePostCategoryForm;



