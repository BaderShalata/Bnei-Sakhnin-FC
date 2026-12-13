"use client";
import type {MultiLangValue} from "@nextjs-shared/shared";

import React, {JSX} from "react";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {fontClassFor} from "@/custom_utils/fonts";
import type {PlayerCardModel} from "./PlayersIndexServer";
import ServerImage from "@/custom_components/layout/image/ServerImage";
import {
    FALLBACK_PLAYER_IMAGE,
    PLAYER_ROLE_LABELS,
    PLAYER_POSITION_LABELS,
} from "@/config/dbEnumMaperConfig";

export default function PlayerCard({item}: Readonly<{ item: PlayerCardModel }>): JSX.Element {
    const {t, currentLng} = useTranslation();
    const fontCls: string = fontClassFor(currentLng);
    const name: string = getStringFromMultiLangValueByLang(item.name, currentLng) ?? "";

    const mapEnumToLabel = (
        value: string | null | undefined,
        dict: Record<string, MultiLangValue>,
        lang: string
    ): string | null => {
        if (!value) return null;
        const mlv: MultiLangValue | undefined = dict[value];
        if (mlv) return getStringFromMultiLangValueByLang(mlv, lang) ?? value;
        return value;
    };

    const roleLabel: string | null = mapEnumToLabel(item.role, PLAYER_ROLE_LABELS, currentLng);
    const posLabel: string | null = mapEnumToLabel(item.positionPrimary, PLAYER_POSITION_LABELS, currentLng);
    const subline: string =
        [roleLabel ?? "", posLabel ?? ""].filter((x: string) => x && x.trim().length > 0).join(" · ");

    return (
        <article
            className="group overflow-hidden rounded-xl border bg-white dark:bg-zinc-900 dark:border-zinc-800 shadow-sm hover:shadow-md transition">
            <Link href={item.href} className="block relative w-full aspect-3/4 bg-gray-200 dark:bg-zinc-800">
                <ServerImage
                    src={item.image ?? FALLBACK_PLAYER_IMAGE}
                    fallbackSrc={FALLBACK_PLAYER_IMAGE}
                    alt={name || "player"}
                    fill
                    sizes="(max-width: 1024px) 50vw, 20vw"
                    className="object-cover group-hover:scale-[1.02] transition-transform"
                />

                {typeof item.shirtNumber === "number" && (
                    <span
                        className="absolute top-2 start-2 rounded-md bg-black/70 text-white text-xs px-2 py-1 font-bold">
            #{item.shirtNumber}
          </span>
                )}

                {subline && (
                    <div className="absolute inset-x-0 bottom-2 flex justify-center px-2">
            <span className="max-w-[90%] truncate rounded-md bg-black/70 text-white text-[11px] leading-5 px-2 py-0.5">
              {subline}
            </span>
                    </div>
                )}
            </Link>

            <div className="p-3 text-center">
                <h3 className={`${fontCls} font-bold text-base line-clamp-1`}>{name}</h3>

                <div className="mt-2 flex justify-center">
                    <Link
                        href={item.href}
                        className="inline-flex items-center rounded-md bg-red-600 text-white px-2.5 py-1.5 text-xs hover:bg-red-700"
                    >
                        {t("viewPlayerProfile")}
                    </Link>
                </div>
            </div>
        </article>
    );
}
