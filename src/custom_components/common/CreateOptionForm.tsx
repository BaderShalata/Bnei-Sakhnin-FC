"use client";
import {ForwardedRef, JSX} from "react";
import React, {forwardRef, useMemo} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {TabScope} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {FormPropsModel, FormRefModel, SaveCreateOptionRequest, SelectOptionModel} from "@nextjs-shared/shared";
import {useSaveCreateOptionService} from "@/custom_hooks/common/useSaveCreateOptionService";
import type {CreateOptionModalInput} from "@/custom_hooks/common/useCreateOptionModal";
import type {MultiLangValue} from "@nextjs-shared/shared";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

type Props = FormPropsModel<CreateOptionModalInput, SelectOptionModel>;

const emptyStateAction = (): SaveCreateOptionRequest => ({
    name: generateEmptyMultiLangValueFromLanguages(languages),
});

const CreateOptionForm = forwardRef<FormRefModel, Props>((props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const prefill = props.data?.prefillName ?? "";

        const initValueObj = useMemo<MultiLangValue>(
            () =>
                prefill
                    ? {...generateEmptyMultiLangValueFromLanguages(languages), en: prefill, ar: prefill}
                    : generateEmptyMultiLangValueFromLanguages(languages),
            [prefill]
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
            ready,
        } = useModalEntityForm<
            SaveCreateOptionRequest,
            unknown,
            SelectOptionModel,
            CreateOptionModalInput
        >({
            ref,
            props,
            emptyStateAction,
            fetcherAction: async () => null,
            toRequestAction: () => {
                const base = emptyStateAction();
                if (prefill) base.name = {...base.name, en: prefill, ar: prefill};
                return base;
            },
            saveHookAction: useSaveCreateOptionService,
            selectIdAction: () => undefined,
        });

        if (!ready) return <CircleLoader sizePx={64}/>;

        return (
            <div className="p-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-6" onSubmit={onSubmit}>
                        <CMultiLangInput
                            name="name"
                            id="name"
                            placeholder={
                                props.data?.placeholderKey ? t(props.data.placeholderKey) : t("enterName")
                            }
                            label={
                                props.data?.fieldLabelKey ? t(props.data.fieldLabelKey) : t("name")
                            }
                            error={errors.name}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={initValueObj}
                            onChange={handleInputChange}
                            isRequired={isRequired("name")}
                            stackedLocaleView
                        />

                    </form>
                </TabScope>
            </div>
        );
    }
);

CreateOptionForm.displayName = "CreateOptionForm";
export default CreateOptionForm;


