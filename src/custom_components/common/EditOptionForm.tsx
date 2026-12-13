"use client";
import {ForwardedRef, JSX} from "react";
import React, {forwardRef, useMemo} from "react";
import {CircleLoader} from "@nextjs-shared/shared";
import {TabScope} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {useModalEntityForm} from "@/custom_hooks/formHooks/useModalEntityForm";
import {FormPropsModel, FormRefModel, SelectOptionModel} from "@nextjs-shared/shared";
import {parseToTwoCharMultiLangValue} from "@nextjs-shared/shared";
import type {EditOptionModalInput} from "@/custom_hooks/common/useEditOptionModal";
import {useSaveUpdateOptionService} from "@/custom_hooks/common/useSaveUpdateOptionService";
import type {MultiLangValue} from "@nextjs-shared/shared";
import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";

type Props = FormPropsModel<EditOptionModalInput, SelectOptionModel>;

const emptyStateAction = (): { name: MultiLangValue } => ({
    name: generateEmptyMultiLangValueFromLanguages(languages),
});

const EditOptionForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const twoCharInit = useMemo<MultiLangValue>(() => {
            const raw = props.data?.option?.name ?? {};
            const two = parseToTwoCharMultiLangValue(raw);
            return {...generateEmptyMultiLangValueFromLanguages(languages), ...two};
        }, [props.data?.option]);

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
            { name: MultiLangValue },
            unknown,
            SelectOptionModel,
            EditOptionModalInput
        >({
            ref,
            props,
            emptyStateAction,
            fetcherAction: async () => null,
            toRequestAction: () => ({name: twoCharInit}),
            saveHookAction: useSaveUpdateOptionService,
            selectIdAction: () => props.data?.option?.id,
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
                            label={props.data?.fieldLabelKey ? t(props.data.fieldLabelKey) : t("name")}
                            error={errors.name}
                            disabled={inProgress}
                            formLocale={formLocale}
                            toggleLocale={toggle}
                            initValue={twoCharInit}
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

EditOptionForm.displayName = "EditOptionForm";
export default EditOptionForm;



