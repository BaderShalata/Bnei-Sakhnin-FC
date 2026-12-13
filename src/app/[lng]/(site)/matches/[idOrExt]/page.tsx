import {languages, origin} from "@/custom_utils/club-seo";
import type {JSX} from "react";
import type {Metadata} from "next";
import {defaultLng} from "@/config/localizationConfig";
import MatchQueries from "@/db/queries/MatchQueries";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {localizedText} from "@/custom_components/website/redesign/localizedText";
import MatchDetailsServer from "@/custom_components/website/matches/MatchDetails/MatchDetailsServer";

type PageParams = { lng?: string; idOrExt: string };

async function getMatchTitle(lng: string | undefined, idOrExt: string): Promise<{title: string; externalId: number} | null> {
    if (!/^-?\d{1,10}$/.test(idOrExt) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrExt)) return null;
    const q = new MatchQueries();
    const asNum = Number(idOrExt);
    if (Number.isFinite(asNum) && (asNum < -2147483648 || asNum > 2147483647)) return null;
    const row = Number.isFinite(asNum) ? await q.getMatchByExternalNumericId(asNum) : await q.getMatchById(idOrExt);
    if (!row) return null;
    const name = (v: MultiLangValue | null) => localizedText(v, lng ?? defaultLng);
    const home = name(row.homeTeam.name as MultiLangValue);
    const away = name(row.awayTeam.name as MultiLangValue);
    const date = row.dateUtc ? new Date(row.dateUtc).toLocaleDateString(lng === "ara" ? "ar" : lng === "heb" ? "he" : "en-GB", {timeZone: "Asia/Jerusalem"}) : "";
    return {title: [home, "×", away, date].filter(Boolean).join(" "), externalId: row.externalNumericId};
}

export async function generateMetadata({params}: { params: Promise<PageParams> }): Promise<Metadata> {
    const {lng = defaultLng, idOrExt} = await params;
    const match = await getMatchTitle(lng, idOrExt);
    if (!match) return {robots: {index: false}};
    const {title, externalId} = match;
    const path = "matches/" + externalId;
    const canonical = origin + "/" + lng + "/" + path;
    return {
        title: title ?? undefined,
        description: title ?? undefined,
        alternates: {canonical, languages: languages(path)},
        openGraph: {title: title ?? undefined, description: title ?? undefined, url: canonical, type: "website"},
        twitter: {card: "summary_large_image", title: title ?? undefined, description: title ?? undefined},
    };
}

type Params = Promise<PageParams>;
export default async function Page({params}: { params: Params }): Promise<JSX.Element> {
    const {lng, idOrExt} = await params;
    return <MatchDetailsServer params={{lng, idOrExt}}/>;
}