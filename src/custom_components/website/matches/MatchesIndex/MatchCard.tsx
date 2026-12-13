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

export default function MatchCard({item}: { item: MatchCardModel }) {
    const {t, currentLng} = useTranslation();

    const homeName = getStringFromMultiLangValueByLang(item.home.name, currentLng) ?? "";
    const awayName = getStringFromMultiLangValueByLang(item.away.name, currentLng) ?? "";
    const league = getStringFromMultiLangValueByLang(item.leagueName, currentLng) ?? "";

    const displayStatus = computeDisplayStatus(item.status, item.dateISO);
    const statusText = translateDisplayStatus(displayStatus, t);

    const hasScore = hasScoreForDisplay(displayStatus, item.home.score, item.away.score);

    const scoreInline =
        typeof item.home.score === "number" && typeof item.away.score === "number"
            ? `${item.home.score} - ${item.away.score}`
            : "—";

    const day = dayText(item.dateISO, currentLng);
    const mon = monthAbbrUpper(item.dateISO, currentLng);

    const timeText =
        displayStatus === "UPCOMING" && (item.localDate || item.localHour)
            ? [item.localDate ?? "", item.localHour ?? ""].filter(Boolean).join(" • ")
            : "";

    return (
        <Link
            href={item.href}
            className="group relative w-full overflow-hidden rounded-xl border dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md transition"
        >
            <div
                className="grid grid-cols-[88px_1fr_120px] lg:grid-cols-[120px_1fr_160px] items-center gap-4 px-3 sm:px-5 py-4">
                {/* Left: date + status */}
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

                {/* Middle: teams + meta */}
                <div className="min-w-0">
                    <div className="flex items-stretch justify-between gap-3">
                        <TeamBox name={homeName} logo={item.home.logo} align="end"/>
                        {/* Score – stacked vertically on desktop, inline on mobile */}
                        <div className="flex items-center justify-center">
                            {/* Desktop: stacked */}
                            <div className="hidden lg:flex flex-col items-center justify-center font-extrabold">
                                <div className="text-2xl tabular-nums">{hasScore ? item.home.score ?? "—" : "—"}</div>
                                <div className="my-1 h-px w-6 bg-gray-300 dark:bg-zinc-700"/>
                                <div className="text-2xl tabular-nums">{hasScore ? item.away.score ?? "—" : "—"}</div>
                            </div>
                            {/* Mobile: inline */}
                            <div
                                className="lg:hidden text-xl sm:text-2xl font-extrabold tabular-nums">{scoreInline}</div>
                        </div>
                        <TeamBox name={awayName} logo={item.away.logo} align="start"/>
                    </div>

                    <div
                        className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                        {league && <span className="font-semibold">{league}</span>}
                        {typeof item.roundNumber === "number" && (
                            <span
                                className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-zinc-800">R{item.roundNumber}</span>
                        )}
                        {timeText && <span>{timeText}</span>}
                        {item.seasonCode && (
                            <span
                                className="ms-auto text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">{item.seasonCode}</span>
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
                className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-gray-200 dark:bg-zinc-800 border">
                {logo ? (
                    <ServerImage src={logo} alt={name || "team"} fill className="object-contain p-1.5"/>
                ) : (
                    <div className="w-full h-full grid place-items-center text-[10px]">LOGO</div>
                )}
            </div>
            {align === "start" && <div className="truncate font-semibold">{name}</div>}
        </div>
    );
}
