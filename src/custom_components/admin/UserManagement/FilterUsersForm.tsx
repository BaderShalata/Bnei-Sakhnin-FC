"use client";
import React, {forwardRef, useEffect, useState} from "react";
import {FormPropsModel, FormRefModel, PaginationModel, SelectOptionModel, ServerSuccessModel} from "@nextjs-shared/shared";
import {useModalForm} from "@/custom_hooks/formHooks/useModalForm";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {useTranslation} from "@/app/i18n/client_translation";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import {CircleLoader} from "@nextjs-shared/shared";
import useModalOpenError from "@/custom_hooks/formHooks/useModalOpenError";
import ComboBox from "@/custom_components/Form/ComboBox";
import {CInput} from "@nextjs-shared/shared";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";
import {
    FiltersOfUsersListModel, ResOfFilterUsersFormData, } from "@/custom_models/admin/usersManagement/userManagmentModels";
import {OpenFilterModalModel} from "@nextjs-shared/shared";
import {useFilterUsersList} from "@/custom_services/usersManagement/filterUsersList";
import type {FilterModel} from "@nextjs-shared/shared";
type Props = FormPropsModel<OpenFilterModalModel, FilterModel[]>;

const FilterUsersForm = forwardRef<FormRefModel, Props>((props, ref) => {
    const emptyState: FiltersOfUsersListModel = {
        userRole: "",
        name: "",
        email: "",
        mobileNumber: "",
    };

    const {currentLng} = useTranslation();
    const {handleModalOpenError} = useModalOpenError();
    const {
        state: bodyData,
        handleInputChange,
        setBodyData
    } = useFormInput<FiltersOfUsersListModel>(emptyState, currentLng);

    const [roleList, setRoleList] = useState<PaginationModel | null>(null);
    const [selectedRole, setSelectedRole] = useState<SelectOptionModel | null>(null);

    // Ensure a callable function even if not provided
    const closeWithData =
        props.closeModalWithData ??
        ((value: FilterModel[]) => {
            void value;
        });


    const {
        t,
        inProgress,
        setInProgress,
        register,
        errors,
        onSubmit,
    } = useModalForm({
        ref,
        props,
        bodyData,
        closeModalWithData: closeWithData,
        useFormFunction: useFilterUsersList
    });

    const [dataNeedFetch, setDataNeedFetch] = useState<boolean>(true);

    useEffect(() => {
        let isMounted = true;
        setInProgress(true);

        if (dataNeedFetch) {
            fetchUtil<ServerSuccessModel<ResOfFilterUsersFormData>, OpenFilterModalModel>({
                path: "api/admin/users-management/filter",
                method: "POST",
                body: {filters: props.data?.filters},
            })
                .then((response) => {
                    if (!isMounted) return;
                    if (response.success.data) {
                        const initBody: FiltersOfUsersListModel = {
                            userRole: response.success.data.formData.selectedRole?.id || "",
                            name: response.success.data.formData.name || "",
                            email: response.success.data.formData.email || "",
                            mobileNumber: response.success.data.formData.mobileNumber || "",
                        };

                        setBodyData(initBody);

                        if (response.success.data.formData.selectedRole) {
                            setSelectedRole(response.success.data.formData.selectedRole);
                        }

                        setRoleList(response.success.data.lookups.rolesList);
                    }
                })
                .catch((error) => {
                    handleModalOpenError({
                        modalId: props.modalId,
                        error,
                    });
                })
                .finally(() => {
                    if (!isMounted) return;
                    setDataNeedFetch(false);
                    setInProgress(false);
                });
        } else {
            setDataNeedFetch(false);
            setInProgress(false);
        }

        return () => {
            isMounted = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!dataNeedFetch) {
        return (
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <form className="flex flex-col gap-4 md:gap-6" onSubmit={onSubmit}>
                    <ComboBox
                        {...register("userRole")}
                        error={errors.userRole}
                        label={t("userRole")}
                        name="userRole"
                        pagination={roleList}
                        initValue={selectedRole}
                        onChange={handleInputChange}
                        isRequired={false}
                    />

                    <CMultiLangInput
                        {...register("name")}
                        name="name"
                        id="name"
                        placeholder={t("name")}
                        label={t("name")}
                        error={errors.name}
                        disabled={inProgress}
                        formLocale={currentLng}
                        initValue={bodyData?.name}
                        onChange={handleInputChange}
                        isRequired={false}
                    />

                    <CInput
                        {...register("email")}
                        alwaysLTR
                        type="email"
                        name="email"
                        id="email"
                        placeholder={t("yourEmail")}
                        label={t("email")}
                        error={errors.email}
                        disabled={inProgress}
                        initValue={bodyData?.email}
                        onChange={handleInputChange}
                        isRequired={false}
                    />

                    <CInput
                        {...register("mobileNumber")}
                        alwaysLTR
                        type="text"
                        name="mobileNumber"
                        id="mobileNumber"
                        placeholder={t("mobileNumberOrWhatsApp")}
                        label={t("mobileNumber")}
                        error={errors.mobileNumber}
                        disabled={inProgress}
                        initValue={bodyData?.mobileNumber}
                        onChange={handleInputChange}
                        isRequired={false}
                    />
                </form>
            </div>
        );
    }

    if (dataNeedFetch) {
        return <CircleLoader sizePx={64}/>;
    }

    return null;
});

FilterUsersForm.displayName = "FilterUsersForm";

export default FilterUsersForm;



