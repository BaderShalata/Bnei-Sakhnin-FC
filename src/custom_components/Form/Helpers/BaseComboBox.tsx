"use client";

import React, {forwardRef, type JSX} from "react";
import type {FieldValues} from "react-hook-form";

import {BaseComboBoxCore} from "@nextjs-shared/shared";
import type {BaseComboBoxProps} from "@nextjs-shared/shared";

import {useTranslation} from "@/app/i18n/client_translation";
import {useCreateOptionModal} from "@/custom_hooks/common/useCreateOptionModal";
import {useEditOptionModal} from "@/custom_hooks/common/useEditOptionModal";
import {useComboCore} from "@/custom_utils/Form/Helpers/useComboCore";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";

function BaseComboBoxInner<TFormValues extends FieldValues = FieldValues>(
    props: BaseComboBoxProps<TFormValues>,
    ref: React.ForwardedRef<HTMLInputElement>,
): JSX.Element {
    const {t, currentLng} = useTranslation();
    const {openModal: openCreateOptionModal} = useCreateOptionModal();
    const {openModal: openEditOptionModal} = useEditOptionModal();

    return (
        <BaseComboBoxCore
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

export const BaseComboBox = forwardRef(BaseComboBoxInner) as <
    TFormValues extends FieldValues = FieldValues
>(
    props: BaseComboBoxProps<TFormValues> & {
        ref?: React.ForwardedRef<HTMLInputElement>;
    },
) => JSX.Element;

export default BaseComboBox;
