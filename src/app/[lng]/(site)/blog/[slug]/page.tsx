import {languages, origin} from "@/custom_utils/club-seo";
import type {JSX} from "react";
import type {Metadata} from "next";
import PostQueries from "@/db/queries/PostQueries";
import {isValidUUID} from "@nextjs-shared/shared";
import PostDetailsServer from "@/custom_components/website/blog/PostDetails/PostDetailsServer";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import {defaultLng} from "@/config/localizationConfig";

/** Minimal fetch for metadata generation */
async function getPostForMeta(slug: string) {
    const queries = new PostQueries();
    const bySlug = await queries.getPostBySlugKey(slug);
    if (bySlug) return bySlug;
    if (isValidUUID(slug)) return queries.getPostById(slug);
    return null;
}

type PageParams = { lng?: string; slug: string };

export async function generateMetadata(
    {params}: { params: Promise<PageParams> }
): Promise<Metadata> {
    const {lng = defaultLng, slug} = await params;
    const p = await getPostForMeta(slug);
    if (!p || p.status !== "PUBLISHED" || p.visibility !== "PUBLIC") return {robots: {index: false}};
    const mq = new MediaQueries();
    const heroUrl =
        (p.heroImageUrl?.trim?.() ?? "") ||
        (p.heroImageMedia && (p.heroImageMedia as MediaWithRelations)?.url
            ? mq.generateFullUrl(p.heroImageMedia as MediaWithRelations)
            : "");

    const title =
        (p.metaTitle as Record<string, string> | null)?.[lng] ||
        (p.title as Record<string, string> | null)?.[lng] ||
        "";
    const description =
        (p.metaDescription as Record<string, string> | null)?.[lng] ||
        (p.summary as Record<string, string> | null)?.[lng] ||
        "";

    const path = "blog/" + encodeURIComponent(p.slugKey || p.id);
    const canonical = origin + "/" + lng + "/" + path;

    return {
        title: title || undefined,
        description: description || undefined,
        alternates: {canonical, languages: languages(path)},
        openGraph: {
            title: title || undefined,
            description: description || undefined,
            url: canonical,
            images: heroUrl ? [{url: heroUrl}] : undefined,
            type: "article",
        },
        twitter: {
            card: heroUrl ? "summary_large_image" : "summary",
            title: title || undefined,
            description: description || undefined,
            images: heroUrl ? [heroUrl] : undefined,
        },
    };
}

type Params = Promise<{ lng?: string; slug: string }>;

export default async function Page({params}: { params: Params }): Promise<JSX.Element> {
    const {lng, slug} = await params;
    return <PostDetailsServer params={{lng, slug}}/>;
}
