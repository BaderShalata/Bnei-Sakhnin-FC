"use client";
import {facebookVideoEmbedUrl} from "@/custom_utils/facebookVideo";
import "../../redesign/video-detail.css";
import {ExternalVideoGate} from "@/custom_components/website/redesign/CookieConsent";

import React, {useMemo, useState} from "react";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {localizedText as getStringFromMultiLangValueByLang} from "../../redesign/localizedText";
import {fontClassFor} from "@/custom_utils/fonts";
import type {HighlightDetailsModel, HighlightTeaserModel} from "./HighlightDetailsServer";
import {pathBase} from "@/custom_utils/urlUtils";
import ServerImage from "@/custom_components/layout/image/ServerImage";
import HighlightCard from "@/custom_components/website/highlights/HighlightsIndex/HighlightCard";
import type {HighlightCardModel} from "@/custom_components/website/highlights/HighlightsIndex/HighlightsIndexServer";
import {isLanguageRTL} from "@nextjs-shared/shared";
import {PlayIcon} from "@heroicons/react/24/solid";

/* ----------------------------- helpers ----------------------------- */
function toDurationText(seconds: number | null | undefined): string {
    if (seconds == null || Number.isNaN(seconds)) return "";
    const s = Math.max(0, Math.trunc(seconds));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

/* ----------------------------- UI bits ----------------------------- */
function TeamLogo(
    {
        src,
        alt,
        size = 20,
    }: {
        src?: string | null;
        alt?: string | null;
        size?: number;
    }) {
    if (!src) {
        return (
            <span
                className="inline-block rounded-full bg-white/20"
                style={{width: size, height: size}}
                aria-hidden
            />
        );
    }
    return (
        <span
            className="inline-block rounded-full overflow-hidden"
            style={{width: size, height: size}}
        >
      <ServerImage
          src={src}
          alt={alt ?? "team"}
          width={size}
          height={size}
          className="object-cover"
      />
    </span>
    );
}

function Scoreboard(
    {
        summary,
        compact = false,
    }: {
        summary?: HighlightDetailsModel["summary"];
        compact?: boolean;
    }) {
    if (!summary?.homeName || !summary?.awayName) return null;
    const hs =
        typeof summary.homeScore === "number" ? String(summary.homeScore) : "–";
    const as =
        typeof summary.awayScore === "number" ? String(summary.awayScore) : "–";

    return (
        <div
            className={`absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-xl bg-black/45 backdrop-blur-sm ${
                compact ? "px-2 py-1" : "px-3 py-2"
            }`}
        >
            <div className="flex items-center gap-1.5">
                <TeamLogo src={summary.homeLogoUrl ?? undefined} alt={summary.homeName} size={compact ? 16 : 20}/>
                <span className={compact ? "text-[10px]" : "text-xs"}>{summary.homeName}</span>
            </div>

            <span className={`font-extrabold text-white ${compact ? "text-xs" : "text-sm"}`}>
        {hs} : {as}
      </span>

            <div className="flex items-center gap-1.5">
                <TeamLogo src={summary.awayLogoUrl ?? undefined} alt={summary.awayName} size={compact ? 16 : 20}/>
                <span className={compact ? "text-[10px]" : "text-xs"}>{summary.awayName}</span>
            </div>
        </div>
    );
}

/** Surface that renders the actual media (poster→play→iframe/video). */
function VideoSurface(
    {
        model,
        title,
    }: {
        model: HighlightDetailsModel;
        title: string;
    }) {
    const [playing, setPlaying] = useState(false);

    if (model.video?.kind === "youtube") {
        // Click-to-play: use cover image as poster, swap to iframe on click
        return (
            <>
                {!playing ? (
                    <button
                        type="button"
                        aria-label="Play highlight"
                        className="group absolute inset-0 w-full h-full"
                        onClick={() => setPlaying(true)}
                    >
                        {model.image ? (
                            <ServerImage
                                src={model.image}
                                alt={title || "highlight"}
                                fill
                                sizes="100vw"
                                className="object-cover transition-transform group-hover:scale-[1.01]"
                            />
                        ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-900"/>
                        )}
                        <span className="absolute inset-0 grid place-items-center">
              <PlayIcon className="w-16 h-16 text-white/90 drop-shadow group-active:scale-95 transition-transform"/>
            </span>
                    </button>
                ) : (
                    <ExternalVideoGate><iframe
                        src={`https://www.youtube.com/embed/${model.video.id}?autoplay=1&rel=0`}
                        title={title || "highlight"}
                        className="absolute inset-0 w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                    /></ExternalVideoGate>
                )}
            </>
        );
    }

    if (model.video?.kind === "facebook") {
        const src=facebookVideoEmbedUrl(model.video.url);
        return src ? <ExternalVideoGate><iframe src={src} title={title || "Facebook video"} className="absolute inset-0 w-full h-full" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen/></ExternalVideoGate> : null;
    }
    if (model.video?.kind === "file") {
        return (
            <video
                className="absolute inset-0 w-full h-full"
                controls
                preload="metadata"
                poster={model.image ?? undefined}
            >
                <source src={model.video.url} type={model.video.mime}/>
            </video>
        );
    }

    // No video available: show poster
    return (
        <div className="absolute inset-0 grid place-items-center bg-zinc-900">
            {model.image ? (
                <ServerImage
                    src={model.image}
                    alt={title || "highlight"}
                    fill
                    sizes="100vw"
                    className="object-cover opacity-80"
                />
            ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-900"/>
            )}
            <PlayIcon className="w-16 h-16 text-white/80"/>
        </div>
    );
}

/* ------------------------------ component ------------------------------ */
export default function HighlightDetailsClient(
    {
        model,
        more,
        translations,
    }: {
        model: HighlightDetailsModel;
        more: ReadonlyArray<HighlightTeaserModel>;
        translations?: { backToHighlights?: string };
    }) {
    const {t, currentLng} = useTranslation();
    const fontCls = fontClassFor(currentLng);
    const title = getStringFromMultiLangValueByLang(model.title, currentLng) ?? "";
    const tag = getStringFromMultiLangValueByLang(model.tag ?? {}, currentLng) ?? "";
    const dur = toDurationText(model.durationSec);

    const [copied, setCopied] = useState<boolean>(false);

    // Map teasers to HighlightCard input
    const moreCards: ReadonlyArray<HighlightCardModel> = useMemo(
        () =>
            more.map((m) => ({
                id: m.id,
                href: m.href,
                title: m.title,
                tag: undefined,
                dateISO: null,
                durationSec: m.durationSec,
                image: m.image,
                summary: m.summary,
            })),
        [more]
    );

    return (
        <article className="vd-page">
            {/* Compact, clean header without a background cover */}
            <header className="club-wrap vd-header">
                <div className="vd-title-row">
                    <span className="vd-eyebrow">SAKHNIN TV / VIDEO</span>{/* Title area keeps flexible width but won't push actions to next line */}
                    <div className="min-w-0 flex-1">
                        <h1
                            className={`${fontCls} text-xl md:text-3xl font-extrabold leading-tight break-words line-clamp-2`}
                        >
                            {title}
                            {tag ? <span className="ms-2 text-red-600">— {tag}</span> : null}
                        </h1>

                        {model.summary?.competition ? (
                            <p className="mt-1 text-xs md:text-sm text-gray-600 dark:text-gray-300 truncate">
                                {model.summary.competition}
                            </p>
                        ) : null}
                    </div>

                    {/* Actions stay side-by-side and never shrink into a new line */}
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href={pathBase("/highlights", currentLng)}
                            className="inline-flex items-center rounded-lg border px-3 py-1.5 text-xs md:text-sm hover:bg-gray-50 dark:hover:bg-zinc-800"
                        >
                            {isLanguageRTL(currentLng) ? "→" : "←"}{" "}
                            {translations?.backToHighlights ?? t("backToHighlights")}
                        </Link>

                        <button
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(model.href);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 1200);
                                } catch {
                                    /* noop */
                                }
                            }}
                            className="inline-flex items-center rounded-lg bg-red-600 text-white px-3 py-1.5 text-xs md:text-sm hover:bg-red-700"
                            aria-label={t("copyLink")}
                        >
                            {copied ? t("copied") : t("copyLink")}
                        </button>
                    </div>
                </div>
            </header>

            {/* Media player (poster used as the video cover; no page background cover) */}
            <section className="club-wrap vd-player">
                <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-black shadow-xl">
                    <div className="relative w-full aspect-video">
                        {/* Video surface (handles YouTube/file/none) */}
                        <VideoSurface model={model} title={title}/>

                        {/* Scoreboard overlay on top of the video */}
                        <Scoreboard summary={model.summary}/>
                    </div>

                    {/* Info bar below the player */}
                    <div className="px-4 py-3 flex items-center justify-between flex-wrap gap-2 text-sm text-zinc-200">
                        <div className="inline-flex items-center gap-3">
                {/*            {typeof model.viewsCount === "number" && (*/}
                {/*                <span className="rounded bg-white/10 px-2 py-1">*/}
                {/*  {model.viewsCount.toLocaleString()} {t("views")}*/}
                {/*</span>*/}
                {/*            )}*/}
                            {dur && (
                                <span className="rounded bg-white/10 px-2 py-1">{dur}</span>
                            )}
                            {model.dateISO && (
                                <span className="rounded bg-white/10 px-2 py-1">
                  {new Intl.DateTimeFormat(
                      currentLng === "ara"
                          ? "ar"
                          : currentLng === "heb"
                              ? "he"
                              : "en",
                      {day: "2-digit", month: "short", year: "numeric"}
                  ).format(new Date(model.dateISO))}
                </span>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* More highlights */}
            {moreCards.length > 0 && (
                <section className="club-wrap vd-more">
                    <h2 className="text-xl md:text-2xl font-extrabold mb-4">
                        {t("moreHighlights")}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 md:gap-6">
                        {moreCards.map((m) => (
                            <HighlightCard key={m.id} item={m}/>
                        ))}
                    </div>
                </section>
            )}
        </article>
    );
}
