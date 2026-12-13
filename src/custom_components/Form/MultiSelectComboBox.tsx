"use client";

import React, {forwardRef, type JSX} from "react";
import type {FieldValues} from "react-hook-form";

import {MultiSelectComboBoxCore} from "@nextjs-shared/shared";
import type {MultiSelectComboBoxCoreProps} from "@nextjs-shared/shared";

import {useTranslation} from "@/app/i18n/client_translation";
import {useComboCore} from "@/custom_utils/Form/Helpers/useComboCore";
import {useCreateOptionModal} from "@/custom_hooks/common/useCreateOptionModal";
import {useEditOptionModal} from "@/custom_hooks/common/useEditOptionModal";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";

function MultiSelectComboBoxInner<TFormValues extends FieldValues = FieldValues>(
    props: MultiSelectComboBoxCoreProps<TFormValues>,
    ref: React.ForwardedRef<HTMLInputElement>,
): JSX.Element {
    const {t, currentLng} = useTranslation();
    const {openModal: openCreateOptionModal} = useCreateOptionModal();
    const {openModal: openEditOptionModal} = useEditOptionModal();

    return (
        <MultiSelectComboBoxCore
            {...props}
            ref={ref}
            t={t}
            currentLng={currentLng}
            useComboCore={useComboCore}
            openCreateOptionModal={openCreateOptionModal}
            openEditOptionModal={openEditOptionModal}
            fetchUtil={fetchUtil}
        />
    );
}

export const MultiSelectComboBox = forwardRef(MultiSelectComboBoxInner) as <
    TFormValues extends FieldValues = FieldValues
>(
    props: MultiSelectComboBoxCoreProps<TFormValues> & {
        ref?: React.ForwardedRef<HTMLInputElement>;
    },
) => JSX.Element;

export default MultiSelectComboBox;
