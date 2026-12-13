"use client";

import React from "react";
import {CInput} from "@nextjs-shared/shared";
import {useTranslation} from "@/app/i18n/client_translation";
import {languages} from "@/config/localizationConfig";

type Props = Omit<React.ComponentProps<typeof CInput>, "t" | "languages">;

export default function CMultiLangInput(props: Props) {
    const {t} = useTranslation();
    return <CInput {...props} t={t} languages={languages} />;
}
