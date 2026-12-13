"use client";

import React from "react";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import ServerImage from "@/custom_components/layout/image/ServerImage";
import type {MatchCardModel} from "./MatchesIndexClient";
import {
    computeDisplayStatus,
    DISPLAY_STATUS_CLASSES,
    translateDisplayStatus,
    hasScoreForDisplay,
} from "../shared/status";
import {dayText, monthAbbrUpper} from "../shared/dates";

export default function MatchCardDesktop({item}: { item: MatchCardModel }) {
    const {t, currentLng} = useTranslation();

    const homeName = getStringFromMultiLangValueByLang(item.home.name, currentLng) ?? "";
    const awayName = getStringFromMultiLangValueByLang(item.away.name, currentLng) ?? "";
    const league = getStringFromMultiLangValueByLang(item.leagueName, currentLng) ?? "";

    const displayStatus = computeDisplayStatus(item.status, item.dateISO);
    const statusText = translateDisplayStatus(displayStatus, t);

    const timeText =
        displayStatus === "UPCOMING" && (item.localDate || item.localHour)
            ? [item.localDate ?? "", item.localHour ?? ""].filter(Boolean).join(" • ")
            : "";

    const day = dayText(item.dateISO, currentLng);
    const mon = monthAbbrUpper(item.dateISO, currentLng);

    const hasScore = hasScoreForDisplay(displayStatus, item.home.score, item.away.score);

    return (
        <Link
            href={item.href}
            className="hidden md:block group relative w-full overflow-hidden rounded-xl border dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md transition"
        >
            <div
                className="grid grid-cols-[100px_1fr_140px] lg:grid-cols-[120px_1fr_160px] items-center gap-4 px-3 lg:px-5 py-4">
                {/* Left: status + date */}
                <div className="flex flex-col items-center justify-center">
                    <div
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold text-white ${DISPLAY_STATUS_CLASSES[displayStatus]}`}
                    >
                        {statusText}
                    </div>
                    <div className="mt-2 text-center">
                        <div className="text-2xl lg:text-3xl font-extrabold tabular-nums">{day}</div>
                        <div
                            className="text-[10px] lg:text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                            {mon}
                        </div>
                    </div>
                </div>

                {/* Middle: teams + horizontal score badge (desktop) */}
                <div className="min-w-0">
                    <div className="flex items-center justify-between gap-3">
                        <TeamBox name={homeName} logo={item.home.logo} align="end"/>

                        <ScoreBadge
                            home={hasScore ? item.home.score : null}
                            away={hasScore ? item.away.score : null}
                        />

                        <TeamBox name={awayName} logo={item.away.logo} align="start"/>
                    </div>

                    <div
                        className="mt-2 flex flex-wrap items-center gap-2 text-xs lg:text-sm text-gray-600 dark:text-gray-300">
                        {league && <span className="font-semibold">{league}</span>}
                        {typeof item.roundNumber === "number" && (
                            <span
                                className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-zinc-800">R{item.roundNumber}</span>
                        )}
                        {timeText && <span>{timeText}</span>}
                        {item.seasonCode && (
                            <span
                                className="ms-auto text-[11px] lg:text-xs text-gray-500 dark:text-gray-400">{item.seasonCode}</span>
                        )}
                    </div>
                </div>

                {/* Right: CTA */}
                <div className="flex items-center justify-center">
                    <span
                        className="inline-flex items-center rounded-lg bg-red-600 text-white px-3 py-2 text-sm font-semibold group-hover:bg-red-700 transition">
                        {t("view")}
                    </span>
                </div>
            </div>
        </Link>
    );
}

function TeamBox(
    {
        name,
        logo,
        align,
    }: {
        name: string;
        logo: string | null;
        align: "start" | "end";
    }) {
    return (
        <div className={`flex items-center gap-2 ${align === "end" ? "justify-end" : "justify-start"} min-w-0`}>
            {align === "end" && <div className="truncate font-semibold text-right">{name}</div>}
            <div
                className="relative w-10 h-10 lg:w-12 lg:h-12 rounded-full overflow-hidden bg-gray-200 dark:bg-zinc-800 border">
                {logo ? (
                    <ServerImage src={logo} alt={name || "team"} fill className="object-contain p-1.5"/>
                ) : (
                    <div className="w-full h-full grid place-items-center text-xs">LOGO</div>
                )}
            </div>
            {align === "start" && <div className="truncate font-semibold">{name}</div>}
        </div>
    );
}

function ScoreBadge({home, away}: { home: number | null; away: number | null }) {
    const isKnown = typeof home === "number" && typeof away === "number";
    return (
        <div
            className="inline-flex items-center justify-center rounded-lg border bg-black text-white dark:bg-zinc-950 dark:border-zinc-700 px-3 py-1.5 min-w-24 lg:min-w-28">
            <span className="text-xl lg:text-2xl font-extrabold tabular-nums tracking-wide">
                {isKnown ? `${home} : ${away}` : "— : —"}
            </span>
        </div>
    );
}
