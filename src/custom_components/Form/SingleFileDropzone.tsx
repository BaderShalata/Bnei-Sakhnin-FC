"use client";

import React, {type JSX} from "react";
import {SingleFileDropzoneCore} from "@nextjs-shared/shared";
import type {SingleFileDropzoneCoreProps} from "@nextjs-shared/shared";
import {useTranslation} from "@/app/i18n/client_translation";
import {getUserToken} from "@/custom_services/auth/userTokenServices";

type Props = Omit<SingleFileDropzoneCoreProps, "t" | "getUserToken"> & {
    uploadUrl?: string;
};

export default function SingleFileDropzone(props: Props): JSX.Element {
    const {t} = useTranslation();

    return (
        <SingleFileDropzoneCore
            {...props}
            t={t}
            getUserToken={getUserToken}
            uploadUrl={props.uploadUrl}
        />
    );
}
