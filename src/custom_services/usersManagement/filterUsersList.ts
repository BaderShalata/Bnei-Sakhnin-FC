import type {ObjectSchema} from "yup";
import type React from "react";
import {FormPropsModel, UseFilterFormHandlerProps, isValidUUID} from "@nextjs-shared/shared";
import {useFilterFormHandler} from "@/custom_hooks/formHooks/useFilterFormHandler";
import type {FilterModel} from "@nextjs-shared/shared";
import type {UseFormFunctionModel} from "@nextjs-shared/shared";
import type {FiltersOfUsersListModel} from "@/custom_models/admin/usersManagement/userManagmentModels";
import {clientValidationSchema as noValidationSchema} from "@/custom_validations/noValidation.client";
import {buildFilters, FieldConfig} from "@nextjs-shared/shared";
import {OpenFilterModalModel} from "@nextjs-shared/shared";

export const useFilterUsersList: UseFormFunctionModel<
    FiltersOfUsersListModel,
    OpenFilterModalModel,
    FilterModel[]
> = (
    setInProgress: React.Dispatch<React.SetStateAction<boolean>>,
    props: FormPropsModel<OpenFilterModalModel, FilterModel[]>,
    bodyData: FiltersOfUsersListModel,
    closeModalWithData: (value: FilterModel[]) => void
) => {
    const parseToFilterModel = async (): Promise<void> => {
        setInProgress(true);

        const fields: FieldConfig<FiltersOfUsersListModel>[] = [
            {key: "name", op: "="},
            {key: "email", op: "="},
            {key: "mobileNumber", op: "="},
        ];

        if (bodyData.userRole && isValidUUID(bodyData.userRole)) {
            fields.push({key: "userRole", op: "="});
        }

        const filters: FilterModel[] = buildFilters(bodyData, fields, []);
        closeModalWithData(filters);

        setInProgress(false);
    };

    const validationSchema = noValidationSchema as ObjectSchema<FiltersOfUsersListModel>;

    const formProps: UseFilterFormHandlerProps<FiltersOfUsersListModel> = {
        validationSchema,
        bodyData,
        parseToFilterModel,
        modalId: props.modalId,
    };

    const {
        register,
        errors,
        onSubmit: rhfOnSubmit,
        trigger,
        requiredFields,
    } = useFilterFormHandler(formProps);

    // Important: keep async signature and do not pass the event to rhfOnSubmit to avoid TS2345 mismatch.
    const onSubmit = async (e?: React.BaseSyntheticEvent): Promise<void> => {
        // Prevent default form submission if an event is provided
        e?.preventDefault?.();
        e?.stopPropagation?.();
        await rhfOnSubmit();
    };

    const typedRequiredFields = requiredFields as (keyof FiltersOfUsersListModel)[];

    return {register, errors, onSubmit, requiredFields: typedRequiredFields, bodyData, trigger};
};
