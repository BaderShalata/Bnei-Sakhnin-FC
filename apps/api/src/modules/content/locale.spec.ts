import { describe, expect, it } from 'vitest';
import { parseAcceptLanguage, resolveTranslation } from './locale';

const ar = { locale: 'ar', title: 'عربي' };
const he = { locale: 'he', title: 'עברית' };
const en = { locale: 'en', title: 'English' };

describe('resolveTranslation', () => {
  it('returns the requested locale when it exists', () => {
    const result = resolveTranslation([ar, he, en], 'he');
    expect(result?.translation).toBe(he);
    expect(result?.isFallback).toBe(false);
  });

  it('falls back to Arabic before Hebrew or English', () => {
    // Arabic is the club's primary language, so it is the first fallback — not English.
    const result = resolveTranslation([ar, en], 'he');
    expect(result?.translation).toBe(ar);
    expect(result?.servedLocale).toBe('ar');
    expect(result?.isFallback).toBe(true);
  });

  it('falls back to Hebrew when Arabic is missing', () => {
    expect(resolveTranslation([he, en], 'ar')?.translation).toBe(he);
  });

  it('never returns an empty result when any translation exists', () => {
    // An article that exists only in Arabic must still render for an English reader.
    // Showing them Arabic is useful; showing them a blank card is not.
    const result = resolveTranslation([ar], 'en');
    expect(result).not.toBeNull();
    expect(result?.translation.title).not.toBe('');
    expect(result?.isFallback).toBe(true);
  });

  it('reports the served locale so the client can mark fallback content', () => {
    const result = resolveTranslation([ar], 'en');
    expect(result?.servedLocale).toBe('ar');
  });

  it('returns null only when there are no translations at all', () => {
    expect(resolveTranslation([], 'ar')).toBeNull();
  });
});

describe('parseAcceptLanguage', () => {
  it('picks the highest-weighted supported language', () => {
    expect(parseAcceptLanguage('en;q=0.5,he;q=0.9,ar;q=0.3')[0]).toBe('he');
  });

  it('ignores regional subtags', () => {
    expect(parseAcceptLanguage('ar-IL,en-US')[0]).toBe('ar');
  });

  it('ignores unsupported languages entirely', () => {
    expect(parseAcceptLanguage('fr-FR,de-DE')).toEqual([]);
  });

  it('handles a missing header', () => {
    expect(parseAcceptLanguage(undefined)).toEqual([]);
  });
});
