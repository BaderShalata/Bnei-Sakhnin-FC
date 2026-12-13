import {languages, origin} from "@/custom_utils/club-seo";
import type {JSX} from "react";
import type {Metadata} from "next";
import {defaultLng} from "@/config/localizationConfig";
import {isValidUUID} from "@nextjs-shared/shared";
import MatchHighlightQueries from "@/db/queries/MatchHighlightQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import HighlightDetailsServer from "@/custom_components/website/highlights/HighlightDetails/HighlightDetailsServer";

/* Minimal fetch for metadata generation */
async function getHighlightForMeta(slug: string) {
    const queries = new MatchHighlightQueries();
    const bySlug = await queries.getMatchHighlightBySlugKey(slug);
    if (bySlug) return bySlug;
    if (isValidUUID(slug)) return queries.getMatchHighlightById(slug);
    return null;
}

type PageParams = { lng?: string; slug: string };

export async function generateMetadata(
    {params}: { params: Promise<PageParams> }
): Promise<Metadata> {
    const {lng = defaultLng, slug} = await params;
    const h = await getHighlightForMeta(slug);
    if (!h || h.visibility !== "PUBLIC") return {robots: {index: false}};

    const mq = new MediaQueries();

    // Build best image for OG (cover -> video poster -> YouTube thumb)
    const cover =
        (h.coverMedia ? mq.generateFullUrl(h.coverMedia) : null) ||
        (h.videoMedia && (h.videoMedia.mimeType || "").toLowerCase().startsWith("image/")
            ? mq.generateFullUrl(h.videoMedia)
            : null) ||
        (h.youtubeUrl
            ? (() => {
                try {
                    const u = new URL(h.youtubeUrl);
                    const host = u.hostname.replace(/^www\./, "");
                    let id: string | null = null;
                    if (host === "youtu.be") id = u.pathname.split("/").filter(Boolean)[0] ?? null;
                    else id = u.searchParams.get("v") ?? null;
                    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
                } catch {
                    return null;
                }
            })()
            : null);

    const path = "highlights/" + encodeURIComponent(h.slugKey || h.id);
    const canonical = origin + "/" + lng + "/" + path;

    const localizedTitle =
        ((h.title as Record<string, string> | null) ?? {})[lng] || "";

    return {
        title: localizedTitle || undefined,
        description: localizedTitle || undefined,
        alternates: {canonical, languages: languages(path)},
        openGraph: {
            title: localizedTitle || undefined,
            description: localizedTitle || undefined,
            url: canonical,
            images: cover ? [{url: cover}] : undefined,
            type: "video.other",
        },
        twitter: {
            card: cover ? "summary_large_image" : "summary",
            title: localizedTitle || undefined,
            description: localizedTitle || undefined,
            images: cover ? [cover] : undefined,
        },
    };
}

type Params = Promise<{ lng?: string; slug: string }>;

export default async function Page({params}: { params: Params }): Promise<JSX.Element> {
    const {lng, slug} = await params;
    return <HighlightDetailsServer params={{lng, slug}}/>;
}
