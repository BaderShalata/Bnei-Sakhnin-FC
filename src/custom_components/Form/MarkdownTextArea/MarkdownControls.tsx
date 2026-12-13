"use client";

import type {JSX} from "react";
import Image from "next/image";
import {createMarkdownControls} from "@nextjs-shared/shared";
import {useMarkdownImageModal} from "@/custom_hooks/core/markdown/markdownImageModal";

const iconPath = "/assets/images/icon/markdown";

const MarkdownControls = createMarkdownControls({
    iconPath,
    NextImage: (props): JSX.Element => {
        const {alt, ...rest} = props;

        return <Image alt={alt ?? ""} {...rest} />;
    },
    useMarkdownImageModal,
});

export default MarkdownControls;
