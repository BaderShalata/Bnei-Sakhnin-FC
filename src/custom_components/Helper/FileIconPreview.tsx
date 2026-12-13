"use client";

import React from "react";
import type {FileState} from "@nextjs-shared/shared";
import {FileIconPreviewCore} from "@nextjs-shared/shared";

const fileTypeToIcon: Record<string, string> = {
    "application/pdf": "/assets/images/icon/file_extension/pdf.svg",
    "video/mp4": "/assets/images/icon/file_extension/mp4.svg",
};

const unknownIconUrl = "/assets/images/icon/file_extension/unknown.svg";

export default function FileIconPreview({file}: { file: FileState }) {
    return (
        <FileIconPreviewCore
            file={file}
            iconMap={fileTypeToIcon}
            unknownIconUrl={unknownIconUrl}
        />
    );
}
