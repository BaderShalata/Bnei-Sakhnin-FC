import {languages, origin} from "@/custom_utils/club-seo";
import type { JSX } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import PlayerQueries from "@/db/queries/PlayerQueries";
import { isValidUUID } from "@nextjs-shared/shared";
import MediaQueries, { type MediaWithRelations } from "@/db/queries/MediaQueries";
import { buildAbsoluteUrl } from "@/custom_utils/urlUtils";
import { defaultLng } from "@/config/localizationConfig";
import PlayerDetailsServer from "@/custom_components/website/players/PlayerDetails/PlayerDetailsServer";

/** Minimal fetch for metadata generation */
async function getPlayerForMeta(slug: string) {
    const queries = new PlayerQueries();
    const bySlug = await queries.getPlayerBySlugKey(slug);
    if (bySlug) return bySlug;
    if (isValidUUID(slug)) return queries.getPlayerById(slug);
    return null;
}

type PageParams = { lng?: string; slug: string };

export async function generateMetadata(
    { params }: { params: Promise<PageParams> }
): Promise<Metadata> {
    const { lng = defaultLng, slug } = await params;
    const p = await getPlayerForMeta(slug);
    if (!p || p.status !== "PUBLISHED" || p.visibility !== "PUBLIC") return {robots: {index: false}};

    const mq = new MediaQueries();
    const heroUrl =
        (p.profileImageUrl?.trim?.() ?? "") ||
        (p.profileImageMedia
            ? mq.generateFullUrl(p.profileImageMedia as MediaWithRelations)
            : "");

    // Prefer localized name; fallback to empty
    const name =
        (p.name as Record<string, string> | null)?.[lng] || "";

    const path = "players/" + p.id;
    const canonical = origin + "/" + lng + "/" + path;

    return {
        title: name || undefined,
        description: name || undefined,
        alternates: {canonical, languages: languages(path)},
        openGraph: {
            title: name || undefined,
            description: name || undefined,
            url: canonical,
            images: heroUrl ? [{ url: heroUrl }] : undefined,
            type: "profile",
        },
        twitter: {
            card: heroUrl ? "summary_large_image" : "summary",
            title: name || undefined,
            description: name || undefined,
            images: heroUrl ? [heroUrl] : undefined,
        },
    };
}

type Params = Promise<{ lng?: string; slug: string }>;

export default async function Page({ params }: { params: Params }): Promise<JSX.Element> {
    const { lng, slug } = await params;
    return <PlayerDetailsServer params={{ lng, slug }} />;
}
