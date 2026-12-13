/** Accept video permalinks only; never fetch or follow user-controlled URLs. */
export function normalizeFacebookVideoUrl(value: unknown): string | null {
    if (typeof value !== "string" || value.length > 2048) return null;
    try {
        const url = new URL(value.trim());
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
        if (!['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com'].includes(url.hostname)) return null;
        const path = url.pathname;
        const id = url.searchParams.get('v');
        if (/^\/(?:watch\/?|video\.php)$/.test(path) && id && /^\d+$/.test(id)) {
            return `https://www.facebook.com/watch/?v=${id}`;
        }
        if (/^\/(?:[^/]+\/)?videos\/(?:[^/]+\/)*\d+\/?$/.test(path) || /^\/reel\/\d+\/?$/.test(path)) {
            return `https://www.facebook.com${path}`;
        }
        return null;
    } catch { return null; }
}

export function facebookVideoEmbedUrl(value: unknown): string | null {
    const url = normalizeFacebookVideoUrl(value);
    return url ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=960` : null;
}
