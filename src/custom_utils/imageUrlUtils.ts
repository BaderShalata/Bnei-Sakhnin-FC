import {PostWithRelations} from "@/db/queries/PostQueries";
import MediaQueries, {MediaWithRelations} from "@/db/queries/MediaQueries";

/** Narrow heroImageMedia existence */
function hasHeroImageMedia(p: unknown): p is { heroImageMedia?: MediaWithRelations | null } {
    return !!p && typeof p === "object" && "heroImageMedia" in (p as Record<string, unknown>);
}

/** Prefer direct URL; fallback to media relation */
export function resolveImageUrl(post: PostWithRelations): string {
    const direct = (post as { heroImageUrl?: string | null })?.heroImageUrl?.trim?.() ?? "";
    if (direct) return direct;

    if (hasHeroImageMedia(post)) {
        const media = post.heroImageMedia;
        if (media?.url && media?.filename) {
            const mq = new MediaQueries();
            return mq.generateFullUrl(media);
        }
    }
    return "";
}
