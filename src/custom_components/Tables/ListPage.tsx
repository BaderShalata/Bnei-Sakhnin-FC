"use client";

import React, {type JSX} from "react";
import {ListPage as SharedListPage} from "@nextjs-shared/shared";
import type {
    ListPageProps,
    ListPageRef,
    RowMeta,
} from "@nextjs-shared/shared";

import {useTranslation} from "@/app/i18n/client_translation";
import {TablePages} from "@/custom_components/Tables/TablePages";

export function ListPage<T>(
    props: ListPageProps<T> & {
        ref?: React.ForwardedRef<ListPageRef<T & RowMeta<string | number, T>>>;
    },
): JSX.Element {
    const {t} = useTranslation();

    return (
        <SharedListPage<T>
            {...props}
            TablePagesComponent={TablePages as any}
            t={t}
        />
    );
}
