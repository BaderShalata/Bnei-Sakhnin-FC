"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {fontClassFor} from "@/custom_utils/fonts";
import type {BlogCardModel} from "./BlogIndexServer";
import {FormattedDate} from "@nextjs-shared/shared";

export default function PostCard({item}: Readonly<{ item: BlogCardModel }>) {
    const {t, currentLng} = useTranslation();
    const fontCls: string = fontClassFor(currentLng);

    const title: string = getStringFromMultiLangValueByLang(item.title, currentLng) ?? "";
    const summary: string = getStringFromMultiLangValueByLang(item.summary, currentLng) ?? "";

    return (
        <article
            className="group rounded-2xl overflow-hidden border bg-white dark:bg-zinc-900 dark:border-zinc-800 shadow-sm hover:shadow-md transition-shadow">
            {/* Image */}
            <Link href={item.href} className="block relative w-full h-48 bg-gray-200 dark:bg-zinc-800">
                {item.image && (
                    <Image
                        src={item.image}
                        alt={title || "post"}
                        fill
                        sizes="(max-width: 1024px) 100vw, 50vw"
                        className="object-cover group-hover:scale-[1.02] transition-transform"
                        priority={false}
                    />
                )}
            </Link>

            {/* Body */}
            <div className="p-4">
                <p className="text-xs text-gray-500 mb-1"><FormattedDate date={item.dateISO} locale={currentLng}/></p>
                <Link href={item.href} className={`${fontCls} font-bold text-lg hover:underline`}>
                    {title}
                </Link>
                {summary && (
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 line-clamp-3">
                        {summary}
                    </p>
                )}

                <div className="mt-3">
                    <Link
                        href={item.href}
                        className="inline-flex items-center rounded-lg bg-red-600 text-white px-3 py-1.5 text-sm hover:bg-red-700"
                    >
                        {t("readMore")}
                    </Link>
                </div>
            </div>
        </article>
    );
}
