"use client";
import type {ForwardedRef, JSX} from "react";
import {forwardRef} from "react";
import {useTranslation} from "@/app/i18n/client_translation";
import {adminUserWords} from "@/custom_utils/adminUsers";
import {CInput} from "@nextjs-shared/shared";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import MultiSelectComboBox from "@/custom_components/Form/MultiSelectComboBox";
import {CircleLoader} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {idsFromSelectOptions} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import {
    ManageUserData,
    ResOfManageUserFormData,
    SaveUserRequestModel,
    UserListInTableModel
} from "@/custom_models/admin/usersManagement/userManagmentModels";
import {useSaveUserDataServices} from "@/custom_hooks/admin/userManagement/saveUserDataServices";
import {userPersonalPhotoKey} from "@/config/mediaUploadProcessesConfig";
import {TabScope} from "@nextjs-shared/shared";
import {MOBILE_EXAMPLE} from "@/config/appConfig";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

type Props = FormPropsModel<ManageUserData, UserListInTableModel>;

/** Creates an empty request state */
const emptyUserStateAction = (): SaveUserRequestModel => ({
    userId: "",
    firstName: generateEmptyMultiLangValueFromLanguages(languages),
    lastName: generateEmptyMultiLangValueFromLanguages(languages),
    email: "",
    mobileNumber: "",
    whatsAppNumber: "",
    newPassword: "",
    profilePicture: "",
    userRoles: [],
    userPermissions: [],
});

/** Fetches form data/lookups from server */
const fetchUserFormDataAction = async (
    userId?: string
): Promise<ResOfManageUserFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfManageUserFormData>, ManageUserData>({
        path: "/api/admin/users-management/data",
        method: "GET",
        body: {userId},
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body ready for submission */
const mapUserServerToRequestAction = (
    server: ResOfManageUserFormData | null
): SaveUserRequestModel => ({
    ...emptyUserStateAction(),
    userId: server?.formData.userId ?? "",
    firstName: server?.formData.firstName ?? generateEmptyMultiLangValueFromLanguages(languages),
    lastName: server?.formData.lastName ?? generateEmptyMultiLangValueFromLanguages(languages),
    email: server?.formData.email ?? "",
    mobileNumber: server?.formData.mobileNumber ?? "",
    whatsAppNumber: server?.formData.whatsAppNumber ?? "",
    newPassword: "",
    profilePicture: server?.formData.personalPhoto?.id,
    userRoles: idsFromSelectOptions(server?.formData.selectedRoles),
    userPermissions: idsFromSelectOptions(server?.formData.selectedPermissions),
});

const ManageUserForm = forwardRef<FormRefModel, Props>((props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
    const {
        t,
        inProgress,
        register,
        errors,
        onSubmit,
        isRequired,
        formLocale,
        toggle,
        handleInputChange,
        data,
        ready,
    } = useModalEntityForm<SaveUserRequestModel, ResOfManageUserFormData, UserListInTableModel, ManageUserData>({
        ref,
        props,
        emptyStateAction: emptyUserStateAction,
        fetcherAction: fetchUserFormDataAction,
        toRequestAction: mapUserServerToRequestAction,
        saveHookAction: useSaveUserDataServices,
        selectIdAction: (d: ManageUserData | undefined) => d?.userId,
    });

    const {currentLng} = useTranslation();
    const labels = adminUserWords(currentLng);

    if (!ready) {
        return <CircleLoader sizePx={64}/>;
    }

    return (
        <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
            <TabScope loop>
                <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                    <fieldset className="au-form-section" disabled={inProgress}><legend>{labels.personal}</legend>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                        <div className="w-full">
                            <CMultiLangInput
                                name="firstName"
                                id="firstName"
                                placeholder={t("yourFirstName")}
                                label={t("firstName")}
                                error={errors.firstName}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.firstName}
                                onChange={handleInputChange}
                                isRequired={isRequired("firstName")}
                            />
                        </div>
                        <div className="w-full">
                            <CMultiLangInput
                                {...register("lastName")}
                                name="lastName"
                                id="lastName"
                                placeholder={t("yourLastName")}
                                label={t("lastName")}
                                error={errors.lastName}
                                disabled={inProgress}
                                formLocale={formLocale}
                                toggleLocale={toggle}
                                initValue={data?.formData.lastName}
                                onChange={handleInputChange}
                                isRequired={isRequired("lastName")}
                            />
                        </div>
                    </div>

                    <SingleFileDropzone
                        initValue={data?.formData.personalPhoto}
                        processKey={userPersonalPhotoKey}
                        name="profilePicture"
                        label={t("profilePicture")}
                        onChangeAction={handleInputChange}
                        id="documentImage"
                        isRequired={isRequired("profilePicture")}
                        error={errors.profilePicture}
                        allowedExtensions={["jpg", "jpeg", "png"]}
                        allowedMimeTypes={["image/jpeg", "image/png"]}
                        allowReplace
                        variant="avatar"
                    />

                    </fieldset>
                    <fieldset className="au-form-section" disabled={inProgress}><legend>{labels.account}</legend>
                    <CInput
                        alwaysLTR
                        type="email"
                        name="email"
                        id="email"
                        placeholder={t("yourEmail")}
                        label={t("email")}
                        error={errors.email}
                        disabled={inProgress}
                        initValue={data?.formData.email}
                        onChange={handleInputChange}
                        isRequired={isRequired("email")}
                    />

                    <CInput
                        alwaysLTR
                        type="text"
                        sanitizeAs="phone"
                        name="mobileNumber"
                        id="mobileNumber"
                        placeholder={t("yourMobileNumber")}
                        description={t("mobileNumberDescription", {
                            exampleNumber: `\u202A${MOBILE_EXAMPLE}\u202C`,
                        })}
                        label={t("mobileNumber")}
                        error={errors.mobileNumber}
                        disabled={inProgress}
                        initValue={data?.formData.mobileNumber}
                        onChange={handleInputChange}
                    />

                    <CInput
                        alwaysLTR
                        type="text"
                        sanitizeAs="phone"
                        name="whatsAppNumber"
                        id="whatsAppNumber"
                        placeholder={t("whatsAppNumber")}
                        description={t("mobileNumberDescription", {
                            exampleNumber: `\u202A${MOBILE_EXAMPLE}\u202C`,
                        })}
                        label={t("whatsAppNumber")}
                        error={errors.whatsAppNumber}
                        disabled={inProgress}
                        initValue={data?.formData.whatsAppNumber}
                        onChange={handleInputChange}
                    />

                    <CInput
                        alwaysLTR
                        type="newPassword"
                        name="newPassword"
                        id="newPassword"
                        placeholder="••••••••"
                        label={t("newPassword")}
                        error={errors.newPassword}
                        disabled={inProgress}
                        onChange={handleInputChange}
                    />

                    <p className="au-form-hint">{labels.passwordHint}</p>
                    </fieldset>
                    <fieldset className="au-form-section au-form-access" disabled={inProgress}><legend>{labels.security}</legend>
                    <p className="au-form-hint">{labels.roleHint}</p>
                    <MultiSelectComboBox<SaveUserRequestModel>
                        error={errors.userRoles}
                        label={t("userRoles")}
                        name="userRoles[]"
                        pagination={data?.lookups.rolesList}
                        initValue={data?.formData.selectedRoles}
                        onChange={handleInputChange}
                        isRequired={isRequired("userRoles")}
                        disabled={inProgress}
                    />

                    <MultiSelectComboBox<SaveUserRequestModel>
                        error={errors.userPermissions}
                        label={t("userPermissions")}
                        name="userPermissions[]"
                        pagination={data?.lookups.permissionsList}
                        initValue={data?.formData.selectedPermissions}
                        onChange={handleInputChange}
                        isRequired={isRequired("userPermissions")}
                        disabled={inProgress}
                    />
                    </fieldset>
                </form>
            </TabScope>
        </div>
    );
});

ManageUserForm.displayName = "ManageUserForm";
export default ManageUserForm;



