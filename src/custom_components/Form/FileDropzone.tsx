"use client";

import React from "react";
import {useTranslation} from "@/app/i18n/client_translation";
import {getUserToken} from "@/custom_services/auth/userTokenServices";
import FileIconPreview from "@/custom_components/Helper/FileIconPreview";

import {FileDropzoneCore} from "@nextjs-shared/shared";

export default function FileDropzone(props: any) {
    const {t} = useTranslation();

    return (
        <FileDropzoneCore
            {...props}
            t={t}
            getUserToken={getUserToken}
            FileIconPreview={FileIconPreview}
        />
    );
}
