export type DisplayStatus =
    | "UPCOMING"
    | "LIVE"
    | "FINISHED"
    | "POSTPONED"
    | "CANCELLED"
    | "UNKNOWN";

export const DISPLAY_STATUS_CLASSES: Record<DisplayStatus, string> = {
    UPCOMING: "bg-blue-600",
    LIVE: "bg-emerald-600 animate-pulse",
    FINISHED: "bg-zinc-700",
    POSTPONED: "bg-orange-600",
    CANCELLED: "bg-red-700",
    UNKNOWN: "bg-gray-500",
};

/** Normalize provider status → display status. */
export function computeDisplayStatus(raw: string, iso: string | null): DisplayStatus {
    const s = (raw || "").toUpperCase();
    if (s === "LIVE") return "LIVE";
    if (s === "FINISHED") return "FINISHED";
    if (s === "POSTPONED") return "POSTPONED";
    if (s === "CANCELLED") return "CANCELLED";
    if (s === "SCHEDULED") return "UPCOMING";
    if (iso) {
        const t = Date.parse(iso);
        if (!Number.isNaN(t) && t > Date.now()) return "UPCOMING";
    }
    return "UNKNOWN";
}

/** Localized status label using i18n t(). */
export function translateDisplayStatus(
    st: DisplayStatus,
    t: (k: string) => string
): string {
    switch (st) {
        case "UPCOMING":
            return t("upcoming");
        case "LIVE":
            return t("live");
        case "FINISHED":
            return t("finished");
        case "POSTPONED":
            return t("postponed");
        case "CANCELLED":
            return t("cancelled");
        default:
            return t("unknown");
    }
}

/** Decide if the score should be shown as numbers. */
export function hasScoreForDisplay(
    st: DisplayStatus,
    home: number | null,
    away: number | null
): boolean {
    return st === "LIVE" || st === "FINISHED" || (typeof home === "number" && typeof away === "number");
}
