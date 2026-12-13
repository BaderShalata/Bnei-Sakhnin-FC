"use client";

import React from "react";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {fontClassFor} from "@/custom_utils/fonts";
import type {HighlightCardModel} from "./HighlightsIndexServer";
import ServerImage from "@/custom_components/layout/image/ServerImage";
import {PlayIcon} from "@heroicons/react/24/solid";

/* ---------------------------- helpers ---------------------------- */

function toDurationText(seconds: number | null | undefined): string {
    if (seconds == null || Number.isNaN(seconds)) return "";
    const s = Math.max(0, Math.trunc(seconds));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function ScoreOverlay({summary, compact = false}: {
    summary?: HighlightCardModel["summary"];
    compact?: boolean;
}) {
    if (!summary?.homeName || !summary?.awayName) return null;
    const hs = typeof summary.homeScore === "number" ? String(summary.homeScore) : "–";
    const as = typeof summary.awayScore === "number" ? String(summary.awayScore) : "–";

    return (
        <div
            className={`absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-md bg-black/45 backdrop-blur-sm ${compact ? "px-2 py-1" : "px-3 py-2"}`}
        >
            <div className="flex items-center gap-1.5">
                {summary.homeLogoUrl ? (
                    <img src={summary.homeLogoUrl} alt={summary.homeName ?? "home"}
                         className={compact ? "w-4 h-4 rounded-full" : "w-5 h-5 rounded-full"} loading="lazy"/>
                ) : <span className={compact ? "w-4 h-4 rounded-full bg-white/20" : "w-5 h-5 rounded-full bg-white/20"}
                          aria-hidden/>}
                <span className={compact ? "text-[10px]" : "text-xs"}>{summary.homeName}</span>
            </div>

            <span className={`font-extrabold text-white ${compact ? "text-xs" : "text-sm"}`}>{hs} : {as}</span>

            <div className="flex items-center gap-1.5">
                {summary.awayLogoUrl ? (
                    <img src={summary.awayLogoUrl} alt={summary.awayName ?? "away"}
                         className={compact ? "w-4 h-4 rounded-full" : "w-5 h-5 rounded-full"} loading="lazy"/>
                ) : <span className={compact ? "w-4 h-4 rounded-full bg-white/20" : "w-5 h-5 rounded-full bg-white/20"}
                          aria-hidden/>}
                <span className={compact ? "text-[10px]" : "text-xs"}>{summary.awayName}</span>
            </div>
        </div>
    );
}

function DurationBadge({text}: { text: string }) {
    if (!text) return null;
    return (
        <span
            className="absolute top-2 start-2 inline-flex items-center gap-1 bg-red-600 text-white text-[10px] font-semibold px-2 py-[2px] rounded">
      <PlayIcon className="w-3.5 h-3.5"/>
            {text}
    </span>
    );
}

/* ------------------------------ card ------------------------------ */

export default function HighlightCard(
    {item, featured = false}: Readonly<{ item: HighlightCardModel; featured?: boolean }>
) {
    const {t, currentLng} = useTranslation();
    const fontCls = fontClassFor(currentLng);
    const title = getStringFromMultiLangValueByLang(item.title, currentLng) ?? "";
    const dur = toDurationText(item.durationSec);

    const aspect = featured ? "aspect-[21/9]" : "aspect-video";

    return (
        <article
            className={`group overflow-hidden rounded-xl border bg-white dark:bg-zinc-900 dark:border-zinc-800 shadow-sm hover:shadow-md transition`}>
            <Link href={item.href} className={`block relative w-full ${aspect} bg-gray-200 dark:bg-zinc-800`}>
                {item.image ? (
                    <ServerImage
                        src={item.image}
                        alt={title || "highlight"}
                        fill
                        sizes={featured ? "(max-width: 1280px) 100vw, 70vw" : "(max-width: 1024px) 50vw, 33vw"}
                        className="object-cover group-hover:scale-[1.02] transition-transform"
                        preload={featured}
                        loading={featured ? "eager" : "lazy"}
                        fetchPriority={featured ? "high" : "auto"}
                    />
                ) : (
                    <div
                        className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-900 grid place-items-center">
                        <PlayIcon className="w-12 h-12 text-white/70"/>
                    </div>
                )}
                <DurationBadge text={dur}/>
                <ScoreOverlay summary={item.summary} compact={!featured}/>
            </Link>

            <div className="p-4">
                <h3 className={`${fontCls} font-extrabold ${featured ? "text-xl" : "text-base"} line-clamp-2`}>
                    {title}
                </h3>

                {item.summary?.competition ? (
                    <p className="mt-1 text-[11px] text-gray-600 dark:text-gray-300">{item.summary.competition}</p>
                ) : null}

                <div className="mt-3">
                    <Link
                        href={item.href}
                        className="inline-flex items-center rounded-md bg-red-600 text-white px-2.5 py-1.5 text-xs hover:bg-red-700"
                    >
                        {t("watchHighlight")}
                    </Link>
                </div>
            </div>
        </article>
    );
}
