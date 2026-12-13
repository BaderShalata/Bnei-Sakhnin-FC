/** Parse last dd.MM.yy from text => "YYYY-MM" */
export function monthKeyFromLocalDate(localDate: string | null): string | null {
    if (!localDate) return null;
    const re = /(\d{2})\.(\d{2})\.(\d{2})/g;
    const matches = Array.from(localDate.matchAll(re));
    if (!matches.length) return null;
    const last = matches[matches.length - 1];
    const yy = Number(last[3]);
    const mm = last[2];
    return `${2000 + yy}-${mm}`;
}

export function monthKeyFromISO(iso: string | null): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}

/** Prefer ISO, fallback to localDate; returns "YYYY-MM" or "TBD". */
export function computeMonthKey(iso: string | null, localDate: string | null): string {
    const fromIso = monthKeyFromISO(iso);
    if (fromIso) return fromIso;
    const fromLocal = monthKeyFromLocalDate(localDate);
    return fromLocal ?? "TBD";
}

export function monthKeyToNum(key: string): number {
    if (key === "TBD") return -1;
    const [y, m] = key.split("-").map(Number);
    return y * 100 + m;
}

export function monthLabel(key: string, locale: string): string {
    if (key === "TBD") return "TBD";
    const [y, m] = key.split("-").map((n) => Number(n));
    const d = new Date(Date.UTC(y, m - 1, 1));
    return d.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

export function dayText(iso: string | null, locale: string): string {
    return iso ? new Date(iso).toLocaleDateString(locale, { day: "2-digit" }) : "—";
}

export function monthAbbrUpper(iso: string | null, locale: string): string {
    return iso
        ? (new Date(iso).toLocaleDateString(locale, { month: "short" }) || "").toUpperCase()
        : "";
}
