"use client";

import {createMarkdownTextArea} from "@nextjs-shared/shared";
import {useTranslation} from "@/app/i18n/client_translation";
import MarkdownTextView from "@/custom_components/Form/MarkdownTextView";
import MarkdownControls from "@/custom_components/Form/MarkdownTextArea/MarkdownControls";

const MarkdownTextArea = createMarkdownTextArea({
    useTranslationHook: useTranslation,
    MarkdownTextView,
    MarkdownControls,
});

export default MarkdownTextArea;
