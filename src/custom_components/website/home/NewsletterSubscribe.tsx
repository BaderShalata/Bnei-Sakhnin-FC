"use client";

import React, {JSX, useMemo, useState} from "react";
import {motion} from "framer-motion";
import Image from "next/image";
import {SendHorizonal} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";

import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";
import {CButton} from "@nextjs-shared/shared";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import {useRegularForm} from "@/custom_hooks/formHooks/useRegularForm";
import {useSaveNewsletterServices} from "@/custom_services/website/newsletterServices";
import type {NewsletterSubscribeModel} from "@/custom_models/website/newsletterModels";

export default function NewsletterSubscribe(): JSX.Element {
    const {t, currentLng} = useTranslation();

    const emptyState: NewsletterSubscribeModel = useMemo(
        () => ({email: ""}),
        []
    );

    const {state: bodyData, handleInputChange, reset} =
        useFormInput<NewsletterSubscribeModel>(emptyState, currentLng);

    const [inProgressLocal] = useState(false);

    const onReset = () => {
        reset();
    };

    const {inProgress, register, errors, onSubmit, requiredFields} =
        useRegularForm<NewsletterSubscribeModel>(
            {onReset},
            bodyData,
            useSaveNewsletterServices
        );

    const loading = inProgress || inProgressLocal;

    return (
        <section
            className="relative flex min-h-[450px] h-[60vh] items-center justify-center overflow-hidden text-white">
            {/* background stadium */}
            <Image
                src="/assets/images/backgrounds/1.png"
                alt="Stadium background"
                fill
                sizes="100vw"
                loading="lazy"
                className="object-cover object-center"
            />

            {/* gradient overlay */}
            <div
                className="absolute inset-0 bg-gradient-to-br from-black/70 via-black/60 to-black/40 backdrop-blur-sm"/>

            {/* card */}
            <motion.div
                initial={{opacity: 0, y: 40}}
                whileInView={{opacity: 1, y: 0}}
                transition={{duration: 0.6, ease: "easeOut"}}
                viewport={{once: true}}
                className="relative z-10 w-full max-w-lg px-6"
            >
                <div className="rounded-2xl bg-white/10 p-8 shadow-2xl ring-1 ring-white/20 backdrop-blur-lg">
                    <h2 className="mb-2 text-center text-2xl font-extrabold uppercase tracking-wider text-red-500 sm:text-3xl">
                        {t("subscribeTitle")}
                    </h2>
                    <p className="mb-8 text-center text-lg font-semibold uppercase sm:text-xl text-gray-200">
                        {t("subscribeDescription")}
                    </p>

                    {/* form */}
                    <form onSubmit={onSubmit} className="flex flex-col gap-4 sm:flex-row">
                        <div className="w-full flex-1">
                            <CMultiLangInput
                                {...register("email")}
                                type="email"
                                id="newsletter_email"
                                name="email"
                                placeholder="your@email.com"
                                error={errors.email}
                                disabled={loading}
                                initValue={bodyData?.email}
                                onChange={handleInputChange}
                                isRequired={requiredFields.some((f) => f === "email")}
                                formLocale={currentLng}
                                className="h-14"
                            />
                        </div>

                        <CButton
                            type="submit"
                            text={
                                <span className="flex items-center justify-center gap-2">
                  {t("subscribeButton")}
                                    <SendHorizonal className="h-5 w-5 rtl:rotate-180 inline-block"/>
                </span>
                            }
                            loading={loading}
                            className="h-14 shrink-0 bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wide"
                        />
                    </form>
                </div>
            </motion.div>
        </section>
    );
}
