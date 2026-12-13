"use client";
import React, {
    JSX,
    RefObject,
    useCallback,
    useEffect,
    useMemo,
    useRef,
} from "react";
import {useTranslation} from "@/app/i18n/client_translation";
import Permissions from "@/config/permissions";
import {ListPage} from "@/custom_components/Tables/ListPage";
import type {ListPageRef} from "@nextjs-shared/shared";
import {addRow, replaceRow} from "@nextjs-shared/shared";
import {ButtonVariant} from "@nextjs-shared/shared";
import type {Column, RowAction, TableAction} from "@nextjs-shared/shared";
import {SliderListInTableModel} from "@/custom_models/admin/slider/sliderModels";
import {useManageSliderModal} from "@/custom_hooks/admin/sliderManagement/useManageSliderModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";

export default function SliderManagement(): JSX.Element {
    /* Refs */
    const listPageRef: RefObject<ListPageRef<SliderListInTableModel> | null> =
        useRef<ListPageRef<SliderListInTableModel>>(null);

    /* Hooks */
    const {t} = useTranslation();
    const {openModal: openManageSliderModal} = useManageSliderModal();
    const {setBreadcrumb} = useAdminPanelBreadCrumbStore();

    /* Permissions */
    const tablePermissions: string[] = [
        Permissions.CREATE_SLIDER.key,
        Permissions.UPDATE_SLIDER.key,
        Permissions.READ_SLIDER.key,
        Permissions.DELETE_SLIDER.key,
    ];

    /* Breadcrumb */
    useEffect((): void => {
        setBreadcrumb([{key: "sliderManagement", href: "/admin-panel/slider", selected: true}]);
    }, [setBreadcrumb]);

    /* Handlers */
    const handleAddSlider = useCallback(async (): Promise<void> => {
        const newRow: SliderListInTableModel | null = await openManageSliderModal({
            dialogTitle: t("addNewSlider"),
        });
        if (newRow && listPageRef.current?.setData) {
            addRow(listPageRef.current.setData, newRow);
        }
    }, [openManageSliderModal, t]);

    const handleModify = useCallback(
        async (row: SliderListInTableModel): Promise<void> => {
            const updatedRow: SliderListInTableModel | null = await openManageSliderModal({
                dialogTitle: t("modifySlider"),
                data: {sliderId: row.sliderId},
            });
            if (updatedRow && listPageRef.current?.setData) {
                replaceRow(listPageRef.current.setData, row.id, updatedRow);
            }
        },
        [openManageSliderModal, t]
    );

    /* Table Actions */
    const tableActions: TableAction[] = useMemo<TableAction[]>(
        () => [
            {
                key: "addNewSlider",
                label: t("addNewSlider"),
                onClick: handleAddSlider,
                variant: ButtonVariant.Success,
            },
        ],
        [t, handleAddSlider]
    );

    /* Row Actions */
    const clientRowActions: RowAction<SliderListInTableModel>[] =
        useMemo<RowAction<SliderListInTableModel>[]>(
            () => [
                {
                    type: "clientButton",
                    key: "modify",
                    onClick: handleModify,
                },
            ],
            [handleModify]
        );

    /* Columns */
    const columns: Column<SliderListInTableModel>[] =
        useMemo<Column<SliderListInTableModel>[]>(
            () => [
                {field: "key", title: t("key"), alwaysLTR: true},
                {field: "nameText", title: t("name")},
                {field: "slidesCount", title: t("slidesCount"), cell: {kind: "number"}},
                {field: "isActive", title: t("isActive")},
            ],
            [t]
        );

    /* JSX */
    return (
        <ListPage<SliderListInTableModel>
            ref={listPageRef}
            apiPath="/api/admin/slider-management/list"
            columns={columns}
            clientRowActions={clientRowActions}
            tableActions={tableActions}
            titleKey="sliderManagement"
            descriptionKey="sliderManagementDescription"
            scrollWithWindow
            generalSearchEnabled
            tablePermissions={tablePermissions}
        />
    );
}
