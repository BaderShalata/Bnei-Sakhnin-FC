/**
 * Locale resolution and fallback.
 *
 * Chain: requested → Arabic → Hebrew → English → any available (ARCHITECTURE.md §8.3).
 * **Never an empty string.** An article that exists only in Arabic must still render for
 * an English reader — showing them Arabic is useful; showing them a blank card is not.
 *
 * The response says which locale was actually served, so the client can mark content that
 * is not in the reader's language rather than pretending it is.
 */
export const SUPPORTED_LOCALES = ['ar', 'he', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

const FALLBACK_ORDER: readonly Locale[] = ['ar', 'he', 'en'];

export function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** Parses an Accept-Language header into an ordered list of supported locales. */
export function parseAcceptLanguage(header: string | undefined): Locale[] {
  if (!header) return [];
  return header
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return {
        tag: (tag ?? '').trim().split('-')[0]?.toLowerCase() ?? '',
        q: q ? Number(q) : 1,
      };
    })
    .sort((a, b) => b.q - a.q)
    .map((entry) => entry.tag)
    .filter(isLocale);
}

export interface Translated {
  locale: string;
}

/**
 * Picks the best available translation, and reports which one it chose.
 *
 * Returns null only when there are no translations at all, which is a data fault rather
 * than a normal case — an article with no translation in any language should not have
 * been publishable.
 */
export function resolveTranslation<T extends Translated>(
  translations: readonly T[],
  requested: string,
): { translation: T; servedLocale: string; isFallback: boolean } | null {
  if (translations.length === 0) return null;

  const exact = translations.find((t) => t.locale === requested);
  if (exact) return { translation: exact, servedLocale: exact.locale, isFallback: false };

  for (const locale of FALLBACK_ORDER) {
    const match = translations.find((t) => t.locale === locale);
    if (match) return { translation: match, servedLocale: match.locale, isFallback: true };
  }

  const any = translations[0]!;
  return { translation: any, servedLocale: any.locale, isFallback: true };
}
