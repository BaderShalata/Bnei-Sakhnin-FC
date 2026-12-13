"use client";
import "../../redesign/player-profile.css";
import type {MultiLangValue} from "@nextjs-shared/shared";

import React, {useMemo, useState, JSX} from "react";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {localizedText as getStringFromMultiLangValueByLang} from "../../redesign/localizedText";
import {fontClassFor} from "@/custom_utils/fonts";
import type {PlayerDetailsModel, PlayerTeaserModel} from "./PlayerDetailsServer";
import {isLanguageRTL} from "@nextjs-shared/shared";
import {pathBase} from "@/custom_utils/urlUtils";
import ServerImage from "@/custom_components/layout/image/ServerImage";
import {FALLBACK_PLAYER_IMAGE, PLAYER_ROLE_LABELS, PLAYER_POSITION_LABELS, PREFERRED_FEET_LABELS} from "@/config/dbEnumMaperConfig";
import PlayerCard from "@/custom_components/website/players/PlayersIndex/PlayerCard";
import type {PlayerCardModel} from "@/custom_components/website/players/PlayersIndex/PlayersIndexServer";

import "react-medium-image-zoom/dist/styles.css";
import {formatNamedMonth} from "@nextjs-shared/shared";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */

/* -------------------------------------------------------------------------- */

function dashIfEmpty(s: string | null | undefined): string {
    const v: string = (s ?? "").toString().trim();
    return v.length ? v : "—";
}

function dashIfNull(n: number | null | undefined, suffix = ""): string {
    return typeof n === "number" ? `${n}${suffix}` : "—";
}

function mapEnumToLabel(
    value: string | null | undefined,
    dict: Record<string, MultiLangValue>,
    lang: string
): string | null {
    if (!value) return null;
    const mlv: MultiLangValue | undefined = dict[value];
    if (mlv) return getStringFromMultiLangValueByLang(mlv, lang) ?? value;
    return value;
}

/** Fix malformed href like: "https://host.com, host.com/ara/players/..." */
function normalizeShareUrl(input: string): string {
    try {
        const raw = (input ?? "").trim();
        if (raw.length === 0) return typeof window !== "undefined" ? window.location.href : input;

        // Split on comma, prefer the last (usually contains the path)
        const parts = raw.split(",").map(s => s.trim()).filter(Boolean);
        let candidate = parts[parts.length - 1] ?? raw; // e.g. "sakhninfc.com/ara/players/uuid"

        // Ensure protocol/origin
        if (!/^https?:\/\//i.test(candidate)) {
            if (candidate.startsWith("//")) {
                candidate = (typeof window !== "undefined" ? window.location.protocol : "https:") + candidate;
            } else if (candidate.startsWith("/")) {
                const origin = typeof window !== "undefined" ? window.location.origin : "";
                candidate = `${origin}${candidate}`;
            } else if (/^[a-z0-9.-]+\//i.test(candidate)) {
                // looks like "domain/path"
                const protocol = typeof window !== "undefined" ? window.location.protocol : "https:";
                candidate = `${protocol}//${candidate}`;
            } else if (typeof window !== "undefined") {
                // fallback to current page
                candidate = window.location.href;
            }
        }

        return candidate;
    } catch {
        return typeof window !== "undefined" ? window.location.href : input;
    }
}

/* Compose compact meta under the title */
function metaLine(
    model: PlayerDetailsModel,
    t: (k: string) => string,
    nationality: string,
    roleText?: string | null
): string {
    const parts: string[] = [];
    if (typeof model.shirtNumber === "number") parts.push(`#${model.shirtNumber}`);
    if (roleText) parts.push(roleText);
    else if (model.role) parts.push(model.role);
    if (model.positionPrimary) {
        parts.push(
            model.positionSecondary
                ? `${model.positionPrimary}/${model.positionSecondary}`
                : model.positionPrimary
        );
    }
    if (nationality) parts.push(`${t("nationality")}: ${nationality}`);
    return parts.join(" • ");
}

type SimpleStats = {
    appearances: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
};

type KPI = { label: string; value: string | number };

/* Formatters */
function fmtPct(n: number | null | undefined): string {
    return typeof n === "number" ? `${n.toFixed(1)}%` : "—";
}

function fmtNum(n: number | null | undefined): string {
    return typeof n === "number" ? `${n}` : "—";
}

function fmtPer90(n: number | null | undefined): string {
    return typeof n === "number" ? n.toFixed(2) : "—";
}

export default function PlayerDetailsClient({
                                                model,
                                                more,
                                            }: {
    model: PlayerDetailsModel;
    more: ReadonlyArray<PlayerTeaserModel>;
    translations?: { backToPlayers?: string };
}): JSX.Element {
    const {t, currentLng} = useTranslation();
    const fontCls: string = fontClassFor(currentLng);

    const name: string = getStringFromMultiLangValueByLang(model.name, currentLng) ?? "";
    const bioHtml: string = getStringFromMultiLangValueByLang(model.biography, currentLng) ?? "";
    const nationality: string =
        model.nationalityName ? getStringFromMultiLangValueByLang(model.nationalityName, currentLng) ?? "" : "";

    // Localize role from enum map
    const roleLabel: string | null = useMemo(
        () => mapEnumToLabel(model.role, PLAYER_ROLE_LABELS, currentLng),
        [model.role, currentLng]
    );

    const headerMeta: string = useMemo(
        () => metaLine(model, t, nationality, roleLabel),
        [model, t, nationality, roleLabel]
    );

    const [copied, setCopied] = useState<boolean>(false);

    // Map teasers to PlayerCard input (exactly 5 items from server)
    const moreCards: ReadonlyArray<PlayerCardModel> = useMemo(
        () =>
            more.map((m) => ({
                id: m.id,
                href: m.href,
                name: m.name,
                role: m.role ?? null,
                positionPrimary: null,
                shirtNumber: typeof m.shirtNumber === "number" ? m.shirtNumber : null,
                image: m.image ?? null,
            })),
        [more]
    );

    const league: SimpleStats = model.league;
    const cup: SimpleStats = model.cup;
    const total: SimpleStats = model.stats;

    const adv = model.advanced;

    const kpis: KPI[] = [
        {label: t("minutes"), value: fmtNum(adv.minutes)},
        {label: t("appearances"), value: fmtNum(adv.appearances)},
        {label: t("goals"), value: fmtNum(adv.goals)},
        {label: t("assists"), value: fmtNum(adv.assists)},
        {
            label: t("expectedGoalsShort"),
            value: fmtNum(Number(adv.expectedGoals.toFixed ? adv.expectedGoals.toFixed(2) : adv.expectedGoals)),
        },
        {label: `${t("shots")} (${t("onTarget")})`, value: `${adv.shots} (${adv.shotsOnTarget})`},
    ];

    const per90Cards: KPI[] = [
        {label: t("goalsPer90"), value: fmtPer90(adv.per90.goalsPer90)},
        {label: t("assistsPer90"), value: fmtPer90(adv.per90.assistsPer90)},
        {label: t("xgPer90"), value: fmtPer90(adv.per90.xgPer90)},
        {label: t("shotsPer90"), value: fmtPer90(adv.per90.shotsPer90)},
        {label: t("passesPer90"), value: fmtPer90(adv.per90.passesPer90)},
        {label: t("dribblesPer90"), value: fmtPer90(adv.per90.dribblesPer90)},
        {label: t("tacklesPer90"), value: fmtPer90(adv.per90.tacklesPer90)},
        {label: t("duelsPer90"), value: fmtPer90(adv.per90.duelsPer90)},
    ];

    const accuracyCards: KPI[] = [
        {label: t("passAccuracy"), value: fmtPct(adv.accuracy.passAccuracyPct)},
        {label: t("crossAccuracy"), value: fmtPct(adv.accuracy.crossAccuracyPct)},
        {label: t("dribbleSuccess"), value: fmtPct(adv.accuracy.dribbleSuccessPct)},
        {label: t("tackleSuccess"), value: fmtPct(adv.accuracy.tackleSuccessPct)},
        {label: t("duelWinRate"), value: fmtPct(adv.accuracy.duelWinPct)},
        {label: t("shotOnTarget"), value: fmtPct(adv.accuracy.shotOnTargetPct)},
        {label: t("longBallAccuracy"), value: fmtPct(adv.accuracy.longBallAccuracyPct)},
        {
            label: t("averagePossession"),
            value: adv.ballPossessionPctAvg !== null ? `${adv.ballPossessionPctAvg.toFixed(1)}%` : "—",
        },
    ];

    /* ---------------------------------------------------------------------- */
    /* Render                                                                  */
    /* ---------------------------------------------------------------------- */
    return (
        <article className="pd-page" dir={isLanguageRTL(currentLng)?"rtl":"ltr"}>
<header className="pd-hero"><div className="club-wrap pd-hero-inner"><div className="pd-intro"><Link className="pd-back" href={pathBase("/players",currentLng)}>{isLanguageRTL(currentLng)?"→":"←"} {t("backToPlayers")}</Link><div className="pd-club"><img src="/assets/brand/sakhnin-crest.png" alt=""/><span>{currentLng==="ara"?"اتحاد ابناء سخنين":currentLng==="heb"?"בני סכנין":"Bnei Sakhnin"}</span><b dir="ltr">26/27</b></div><h1><bdi>{name}</bdi></h1><div className="pd-tags"><span>{mapEnumToLabel(model.positionPrimary,PLAYER_POSITION_LABELS,currentLng)||roleLabel||"—"}</span>{nationality&&<span>{nationality}</span>}</div><a className="pd-stats-link" href="#player-statistics">{t("keyMetrics")} {isLanguageRTL(currentLng)?"↙":"↘"}</a></div><div className="pd-art"><span className="pd-big-number" aria-hidden="true">{model.shirtNumber??""}</span><div className="pd-portrait"><ServerImage src={model.image??FALLBACK_PLAYER_IMAGE} fallbackSrc={FALLBACK_PLAYER_IMAGE} alt={name} fill sizes="(max-width:700px) 75vw, 380px" className="object-contain" preload loading="eager"/></div><span className="pd-shirt-label">#{model.shirtNumber??"—"}</span></div></div></header>
<section className="club-wrap pd-main">
                <div className="xl:col-span-8">
                    {/* Personal details card */}
                    <div className="rounded-2xl border bg-white/90 dark:bg-zinc-900/90 dark:border-zinc-800 shadow-sm">
                        <div className="pd-personal px-5 md:px-7 py-5 md:py-6">
                            <h2 className="text-lg md:text-xl font-extrabold">{t("personalDetails")}</h2>

                            <div className="pd-personal-grid">
                                <Detail label={t("dob")}
                                        value={model.birthISO ? formatNamedMonth(model.birthISO, currentLng) : "—"}/>
                                <Detail label={t("nationality")} value={dashIfEmpty(nationality)}/>
                                <Detail label={t("height")} value={dashIfNull(model.heightCm, " cm")}/>
                                <Detail label={t("weight")} value={dashIfNull(model.weightKg, " kg")}/>
                                <Detail label={t("preferredFoot")} value={dashIfEmpty(mapEnumToLabel(model.preferredFoot,PREFERRED_FEET_LABELS,currentLng))}/>
                                <Detail label={t("age")} value={dashIfNull(model.age)}/>
                            </div>
                        </div>

                        {/* KPIs */}
                        <div id="player-statistics" className="pd-stats px-5 md:px-7 pb-6">
                            <h3 className="text-lg font-extrabold mt-2">{t("keyMetrics")} <small dir="ltr">26/27</small></h3>
                            <div className="pd-kpis">
                                {kpis.map((k) => (
                                    <KpiCard key={k.label} label={k.label} value={k.value}/>
                                ))}
                            </div>

                            <details className="pd-advanced"><summary>{t("detailedBreakdown")}</summary>{/* Accuracy */}
                            <h3 className="text-lg font-extrabold mt-6">{t("accuracyEfficiency")}</h3>
                            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
                                {accuracyCards.map((k) => (
                                    <KpiCard key={k.label} label={k.label} value={k.value}/>
                                ))}
                            </div>

                            {/* Per90 */}
                            <h3 className="text-lg font-extrabold mt-6">{t("per90Minutes")}</h3>
                            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
                                {per90Cards.map((k) => (
                                    <KpiCard key={k.label} label={k.label} value={k.value}/>
                                ))}
                            </div>

                            {/* Totals table (league/cup/total) */}
                            <h3 className="text-lg font-extrabold mt-6">{t("generalStats")}</h3>
                            <div className="pd-table-scroll mt-2 overflow-hidden rounded-xl border dark:border-zinc-800">
                                <table className="w-full text-center text-sm">
                                    <thead className="bg-gray-50 dark:bg-zinc-800/60">
                                    <tr className="text-gray-700 dark:text-gray-200">
                                        <Th>{t("competition")}</Th>
                                        <Th>{t("appearances")}</Th>
                                        <Th>{t("goals")}</Th>
                                        <Th>{t("assists")}</Th>
                                        <Th>{t("yellowCards")}</Th>
                                        <Th>{t("redCards")}</Th>
                                    </tr>
                                    </thead>
                                    <tbody className="divide-y dark:divide-zinc-800">
                                    <Tr>
                                        <Td className="font-medium">{t("league")}</Td>
                                        <Td>{league.appearances}</Td>
                                        <Td>{league.goals}</Td>
                                        <Td>{league.assists}</Td>
                                        <Td>{league.yellowCards}</Td>
                                        <Td>{league.redCards}</Td>
                                    </Tr>
                                    <Tr>
                                        <Td className="font-medium">{t("cup")}</Td>
                                        <Td>{cup.appearances}</Td>
                                        <Td>{cup.goals}</Td>
                                        <Td>{cup.assists}</Td>
                                        <Td>{cup.yellowCards}</Td>
                                        <Td>{cup.redCards}</Td>
                                    </Tr>
                                    <Tr className="bg-gray-50/60 dark:bg-zinc-800/40">
                                        <Td className="font-semibold">{t("total")}</Td>
                                        <Td>{total.appearances}</Td>
                                        <Td>{total.goals}</Td>
                                        <Td>{total.assists}</Td>
                                        <Td>{total.yellowCards}</Td>
                                        <Td>{total.redCards}</Td>
                                    </Tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* Detailed breakdown */}
                            <h3 className="text-lg font-extrabold mt-6">{t("detailedBreakdown")}</h3>
                            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                                <DetailGroup
                                    title={t("shooting")}
                                    items={[
                                        [
                                            t("expectedGoalsShort"),
                                            fmtNum(Number(adv.expectedGoals.toFixed ? adv.expectedGoals.toFixed(2) : adv.expectedGoals)),
                                        ],
                                        [t("shots"), `${adv.shots}`],
                                        [t("onTarget"), `${adv.shotsOnTarget}`],
                                        [t("shotAccuracy"), fmtPct(adv.accuracy.shotOnTargetPct)],
                                        [t("shotsInsideArea"), `${adv.shotsInsideArea}`],
                                        [t("shotsOutsideArea"), `${adv.shotsOutsideArea}`],
                                        [t("blockedShots"), `${adv.blockedShots}`],
                                        [t("bigChances"), `${adv.bigChances}`],
                                        [t("touchesInBox"), `${adv.touchesInOppBox}`],
                                    ]}
                                />
                                <DetailGroup
                                    title={t("passing")}
                                    items={[
                                        [t("passes"), `${adv.passes}`],
                                        [t("accuratePasses"), `${adv.accuratePasses}`],
                                        [t("passAccuracy"), fmtPct(adv.accuracy.passAccuracyPct)],
                                        [t("crosses"), `${adv.crosses}`],
                                        [t("accurateCrosses"), `${adv.accurateCrosses}`],
                                        [t("crossAccuracy"), fmtPct(adv.accuracy.crossAccuracyPct)],
                                        [t("longBalls"), `${adv.longBalls}`],
                                        [t("accurateLongBalls"), `${adv.accurateLongBalls}`],
                                        [t("longBallAccuracy"), fmtPct(adv.accuracy.longBallAccuracyPct)],
                                        [t("corners"), `${adv.corners}`],
                                    ]}
                                />
                                <DetailGroup
                                    title={t("defendingDuels")}
                                    items={[
                                        [t("tackles"), `${adv.tackles}`],
                                        [t("tacklesWon"), `${adv.tacklesSuccess}`],
                                        [t("tackleSuccess"), fmtPct(adv.accuracy.tackleSuccessPct)],
                                        [t("duels"), `${adv.duels}`],
                                        [t("duelsWon"), `${adv.duelsWon}`],
                                        [t("duelWinRate"), fmtPct(adv.accuracy.duelWinPct)],
                                        [t("possWonAtt3rd"), `${adv.possWonAtt3rd}`],
                                    ]}
                                />
                                <DetailGroup
                                    title={t("disciplineOthers")}
                                    items={[
                                        [t("yellowCards"), `${adv.yellowCards}`],
                                        [t("redCards"), `${adv.redCards}`],
                                        [t("foulsCommitted"), `${adv.foulsCommitted}`],
                                        [t("foulsDrawn"), `${adv.foulsDrawn}`],
                                        [t("offsides"), `${adv.offsides}`],
                                        [
                                            t("averagePossession"),
                                            adv.ballPossessionPctAvg !== null ? `${adv.ballPossessionPctAvg.toFixed(1)}%` : "—",
                                        ],
                                    ]}
                                />
                            </div>

                            </details>{/* Bio */}
                            {bioHtml && (
                                <div
                                    className="prose dark:prose-invert max-w-none mt-6"
                                    dangerouslySetInnerHTML={{__html: bioHtml}}
                                />
                            )}

                            {/* Recent matches */}
                            {model.recent.length > 0 && (
                                <>
                                    <h3 className="text-lg font-extrabold mt-8">{t("recentMatches")}</h3>
                                    <div className="pd-table-scroll mt-2 overflow-hidden rounded-xl border dark:border-zinc-800">
                                        <table className="w-full text-center text-sm">
                                            <thead className="bg-gray-50 dark:bg-zinc-800/60">
                                            <tr className="text-gray-700 dark:text-gray-200">
                                                <Th>{t("date")}</Th>
                                                <Th>{t("opponent")}</Th>
                                                <Th>{t("resultShort")}</Th>
                                                <Th>{t("minutesShort")}</Th>
                                                <Th>{t("goalsShort")}</Th>
                                                <Th>{t("assistsShort")}</Th>
                                                <Th>{t("expectedGoalsShort")}</Th>
                                                <Th>{t("yellowCardsShort")}</Th>
                                                <Th>{t("redCardsShort")}</Th>
                                            </tr>
                                            </thead>
                                            <tbody className="divide-y dark:divide-zinc-800">
                                            {model.recent.map((m) => {
                                                const opp = m.opponentName
                                                    ? getStringFromMultiLangValueByLang(m.opponentName, currentLng) ?? ""
                                                    : "";
                                                return (
                                                    <Tr key={m.matchId}>
                                                        <Td>{m.dateISO ? formatNamedMonth(m.dateISO, currentLng) : "—"}</Td>
                                                        <Td className="font-medium">{opp || "—"}</Td>
                                                        <Td>{m.scoreText ? `${(m.result ? currentLng==="ara"?({W:"فوز",D:"تعادل",L:"خسارة"}[m.result||"W"]):currentLng==="heb"?({W:"ניצחון",D:"תיקו",L:"הפסד"}[m.result||"W"]):m.result : "")} ${m.scoreText}` : m.result ?? "—"}</Td>
                                                        <Td>{m.minutes}</Td>
                                                        <Td>{m.goals}</Td>
                                                        <Td>{m.assists}</Td>
                                                        <Td>{typeof m.expectedGoals === "number" ? m.expectedGoals.toFixed(2) : "—"}</Td>
                                                        <Td>{m.yellowCards}</Td>
                                                        <Td>{m.redCards}</Td>
                                                    </Tr>
                                                );
                                            })}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}

                            {/* Actions */}
                            <div className="mt-6 flex flex-wrap items-center gap-2">
                                <Link
                                    href={pathBase("/players", currentLng)}
                                    className="inline-flex items-center rounded-lg border px-3 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-zinc-800"
                                >
                                    {isLanguageRTL(currentLng) ? "→" : "←"} {t("backToPlayers")}
                                </Link>
                                <button
                                    onClick={async () => {
                                        try {
                                            const toCopy = normalizeShareUrl(model.href);
                                            await navigator.clipboard.writeText(toCopy);
                                            setCopied(true);
                                            setTimeout(() => setCopied(false), 1200);
                                        } catch {
                                            /* noop */
                                        }
                                    }}
                                    className="inline-flex items-center rounded-lg bg-red-600 text-white px-3 py-1.5 text-sm hover:bg-red-700"
                                    aria-label={t("copyLink")}
                                >
                                    {copied ? t("copied") : t("copyLink")}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* More players */}
            {moreCards.length > 0 && (
                <section className="club-wrap pd-more">
                    <h2 className="text-xl md:text-2xl font-extrabold mb-4">{t("morePlayers")}</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6">
                        {moreCards.map((m) => (
                            <PlayerCard key={m.id} item={m}/>
                        ))}
                    </div>
                </section>
            )}
        </article>
    );
}

/* ------------------------------ UI bits ---------------------------------- */
function Detail({label, value}: { label: string; value: string }): JSX.Element {
    return (
        <div className="pd-detail">
            <div className="text-sm text-gray-500 dark:text-gray-400">{label}</div>
            <div className="text-base font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">{value}</div>
        </div>
    );
}

function Th({children}: { children: React.ReactNode }): JSX.Element {
    return <th className="px-3 py-2 font-semibold text-xs md:text-sm">{children}</th>;
}

function Tr({children, className = ""}: { children: React.ReactNode; className?: string }): JSX.Element {
    return <tr className={className}>{children}</tr>;
}

function Td({children, className = ""}: { children: React.ReactNode; className?: string }): JSX.Element {
    return <td className={`px-3 py-2 ${className}`}>{children}</td>;
}

function KpiCard({label, value}: { label: string; value: string | number }): JSX.Element {
    return (
        <div className="pd-kpi">
            <div className="text-[11px] leading-3 text-gray-500 dark:text-gray-400">{label}</div>
            <div className="mt-1 text-lg font-extrabold">{value}</div>
        </div>
    );
}

function DetailGroup({title, items}: { title: string; items: ReadonlyArray<[string, string]> }): JSX.Element {
    return (
        <section className="rounded-xl border dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90">
            <header className="px-4 pt-3">
                <h4 className="text-sm font-extrabold">{title}</h4>
            </header>
            <div className="px-4 pb-3 pt-2 grid grid-cols-2 gap-2">
                {items.map(([k, v]) => (
                    <div key={k} className="rounded-lg border dark:border-zinc-800 px-3 py-2 text-center">
                        <div className="text-[11px] leading-3 text-gray-500 dark:text-gray-400">{k}</div>
                        <div className="mt-1 text-base font-semibold">{v}</div>
                    </div>
                ))}
            </div>
        </section>
    );
}
