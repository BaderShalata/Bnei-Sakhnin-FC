"use client";

import React from "react";
import Link from "next/link";
import {useTranslation } from "@/app/i18n/client_translation";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {isLanguageRTL} from "@nextjs-shared/shared";
import ServerImage from "@/custom_components/layout/image/ServerImage";
import type { MatchCardModel } from "./MatchesIndexClient";
import {
    computeDisplayStatus,
    DISPLAY_STATUS_CLASSES,
    translateDisplayStatus,
    hasScoreForDisplay,
} from "../shared/status";

export default function MatchCardMobile({ item }: { item: MatchCardModel }) {
    const { currentLng, t } = useTranslation();
    const rtl = isLanguageRTL(currentLng);

    const homeName = getStringFromMultiLangValueByLang(item.home.name, currentLng) ?? "";
    const awayName = getStringFromMultiLangValueByLang(item.away.name, currentLng) ?? "";
    const league = getStringFromMultiLangValueByLang(item.leagueName, currentLng) ?? "";

    const displayStatus = computeDisplayStatus(item.status, item.dateISO);
    const pillText = translateDisplayStatus(displayStatus, t);
    const pillCls = DISPLAY_STATUS_CLASSES[displayStatus];

    const dt = item.dateISO ? new Date(item.dateISO) : null;
    const dateLine =
        dt?.toLocaleDateString(currentLng, {
            weekday: "long",
            day: "2-digit",
            month: "long",
            year: "numeric",
        }) || item.localDate || "";

    const timeBig =
        dt?.toLocaleTimeString(currentLng, { hour: "2-digit", minute: "2-digit" }) || item.localHour || "";

    const hasScore = hasScoreForDisplay(displayStatus, item.home.score, item.away.score);

    return (
        <Link
            href={item.href}
            className="md:hidden block w-full overflow-hidden rounded-2xl border dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md transition"
        >
            <div className="p-4">
                {/* Status pill */}
                <div className="w-full flex justify-center">
          <span className={`inline-flex items-center rounded-full ${pillCls} text-white text-xs font-bold px-3 py-1`}>
            {pillText}
          </span>
                </div>

                {/* Teams stacked */}
                <div className="mt-4 space-y-3">
                    <TeamRow rtl={rtl} name={homeName} logo={item.home.logo} />
                    <div className="h-px bg-gray-200 dark:bg-zinc-800" />
                    <TeamRow rtl={rtl} name={awayName} logo={item.away.logo} />
                </div>

                {/* Date & time / score */}
                <div className="mt-4 text-center text-sm text-gray-600 dark:text-gray-300">{dateLine}</div>

                {displayStatus === "UPCOMING" ? (
                    <div className="mt-2 text-center">
                        <div className="text-4xl font-extrabold tracking-wide">{timeBig}</div>
                    </div>
                ) : (
                    <div className="mt-3 flex items-center justify-center gap-2">
                        <ScoreBox value={hasScore ? item.home.score ?? "—" : "—"} />
                        <span className="text-xl font-extrabold">:</span>
                        <ScoreBox value={hasScore ? item.away.score ?? "—" : "—"} />
                    </div>
                )}

                {/* League hint */}
                {league && (
                    <div className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400">
                        {league}
                        {item.seasonCode ? ` • ${item.seasonCode}` : ""}
                    </div>
                )}
            </div>
        </Link>
    );
}

function TeamRow({
                     rtl,
                     name,
                     logo,
                 }: {
    rtl: boolean;
    name: string;
    logo: string | null;
}) {
    return (
        <div className={`flex items-center justify-between ${rtl ? "flex-row-reverse text-right" : "flex-row"}`}>
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-gray-200 dark:bg-zinc-800 border">
                {logo ? (
                    <ServerImage src={logo} alt={name || "team"} fill className="object-contain p-1.5" />
                ) : (
                    <div className="w-full h-full grid place-items-center text-[10px]">LOGO</div>
                )}
            </div>
            <div className="flex-1 px-3 truncate font-extrabold text-base">{name}</div>
            <span className="text-xl text-gray-400">—</span>
        </div>
    );
}

function ScoreBox({ value }: { value: number | string }) {
    return (
        <div className="min-w-10 h-10 rounded-lg bg-black text-white grid place-items-center text-xl font-extrabold px-2">
            {value}
        </div>
    );
}
