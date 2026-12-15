/**
 * The club website's news, in this API's terms.
 *
 * The website's editors write the club's stories in its admin (its `Post` table), and the
 * website lists every published, public one on its news page, newest first
 * (BlogIndexServer.tsx in the website's code). The app shows the same stories on its home page
 * and news list, so a supporter reads in the app what the website publishes.
 *
 * Everything in this file is pure: rows from the website's database in, plain objects out.
 * club-site-import.service.ts writes them to this API's articles.
 */
import {
  firstText,
  inLocaleScript,
  siteRef,
  siteText,
  type Locale,
  type Localized,
} from './club-site.mapping';

/** A published, public story as club-site.source.ts reads it. */
export interface SitePostRow {
  id: string;
  slugKey: string | null;
  /** jsonb keyed `ara`, `heb`, `eng`, as all the website's text. */
  title: unknown;
  summary: unknown;
  /** The story itself, in Markdown, in each language. */
  content: unknown;
  isFeatured: boolean;
  publishedAt: Date | null;
  createdAt: Date;
  /** The address the website's editors gave the story's picture, if any. */
  heroImageUrl: string | null;
  /** The picture they uploaded to the website's media server, if any. */
  heroMediaUrl: string | null;
  categoryKey: string | null;
  categoryName: unknown;
}

export interface StoryTranslation {
  title: string;
  summary: string | null;
  body: string;
}

export interface Story {
  ref: string;
  /** The slug a new article is given; an article keeps its slug once it has one. */
  slug: string;
  translations: Partial<Record<Locale, StoryTranslation>>;
  /** The titles alone, for the cover's alternative text. */
  titles: Localized;
  isFeatured: boolean;
  publishedAt: Date;
  /** The website's category, matched to ours by slug; null when the story has none. */
  category: { slug: string; names: Localized } | null;
  /** Where the cover can be fetched, best first, as the website itself picks it. */
  coverSources: string[];
}

/** This API's limits: article_translations.title and .summary, category_translations.name. */
const TITLE_MAX = 200;
const SUMMARY_MAX = 400;
const CATEGORY_NAME_MAX = 80;
/**
 * articles.slug holds 140 characters; a slug is kept to 100, so the suffix the importer adds
 * when one of the club's own stories has it still fits. categories.slug holds 60.
 */
const SLUG_MAX = 100;
const CATEGORY_SLUG_MAX = 60;

const LOCALE_KEYS: ReadonlyArray<readonly [string, Locale]> = [
  ['ara', 'ar'],
  ['heb', 'he'],
  ['eng', 'en'],
];

/**
 * A published story as an article, or null when it has no title in any language the app can
 * show it in.
 *
 * A language is kept only when its title is written in that language's script. The website's
 * editors sometimes fill all three titles with the same one; kept as, say, English, a Hebrew
 * story would reach an English reader as if it were theirs. Left out, the reader is served
 * the story in the language it is written in, marked by the API as a fallback — which is true.
 * A summary in the wrong script is dropped for the same reason. A language with a title but no
 * story text reads its summary as the text, as the website's card does.
 */
export function sitePost(row: SitePostRow): Story | null {
  const titles = siteText(row.title);
  const summaries = siteText(row.summary);
  const bodies = siteStory(row.content);

  const translations: Partial<Record<Locale, StoryTranslation>> = {};
  const kept: Localized = {};
  for (const [, locale] of LOCALE_KEYS) {
    const title = titles[locale];
    if (!title || !inLocaleScript(locale, title)) continue;
    const rawSummary = summaries[locale];
    const summary =
      rawSummary && inLocaleScript(locale, rawSummary)
        ? rawSummary.slice(0, SUMMARY_MAX)
        : null;
    translations[locale] = {
      title: title.slice(0, TITLE_MAX),
      summary,
      body: bodies[locale] || summary || '',
    };
    kept[locale] = translations[locale].title;
  }
  if (!firstText(kept)) return null;

  return {
    ref: siteRef('post', row.id),
    slug: storySlug(row),
    translations,
    titles: kept,
    isFeatured: row.isFeatured === true,
    publishedAt: row.publishedAt ?? row.createdAt,
    category: storyCategory(row.categoryKey, row.categoryName),
    coverSources: [row.heroImageUrl, row.heroMediaUrl].filter(
      (u): u is string => typeof u === 'string' && u.startsWith('https://'),
    ),
  };
}

/** The story text in each language, as plain paragraphs; blank languages are left out. */
export function siteStory(value: unknown): Localized {
  const out: Localized = {};
  if (!value || typeof value !== 'object') return out;
  for (const [key, locale] of LOCALE_KEYS) {
    const raw = (value as Record<string, unknown>)[key];
    if (typeof raw !== 'string') continue;
    const text = storyText(raw);
    if (text) out[locale] = text;
  }
  return out;
}

/**
 * A slug the API's admin would accept (`^[a-z0-9]+(?:-[a-z0-9]+)*$`): the website's own key
 * when it is in Latin letters — the one in the story's address on the website, whole — else the
 * English title, else one made from the website's id. A long title is cut between words. The
 * importer adds a suffix if an article of the club's own already has it.
 */
export function storySlug(row: Pick<SitePostRow, 'id' | 'slugKey' | 'title'>): string {
  const candidates = [row.slugKey ?? '', siteText(row.title).en ?? ''];
  for (const candidate of candidates) {
    const slug = cleanSlug(candidate, SLUG_MAX);
    if (slug) return slug;
  }
  return `news-${row.id
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase()
    .slice(0, 12)}`;
}

function storyCategory(key: string | null, name: unknown): Story['category'] {
  const slug = cleanSlug(key ?? '', CATEGORY_SLUG_MAX);
  if (!slug) return null;
  const names: Localized = {};
  for (const [locale, text] of Object.entries(siteText(name)) as [Locale, string][]) {
    if (inLocaleScript(locale, text)) names[locale] = text.slice(0, CATEGORY_NAME_MAX);
  }
  return { slug, names };
}

/**
 * Lower-case Latin letters and digits joined by single hyphens, at most `max` long, cut at a
 * hyphen rather than inside a word. Accents are dropped; any other script yields nothing.
 */
export function cleanSlug(text: string, max: number): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= max) return slug;
  const cut = slug.lastIndexOf('-', max);
  return cut > 0 ? slug.slice(0, cut) : slug.slice(0, max);
}

// ---------------------------------------------------------------------------
// Markdown to paragraphs
// ---------------------------------------------------------------------------

/**
 * A link's address, and its title if any: bare, with parentheses inside it as a Wikipedia
 * address has, or in angle brackets as the website's editor writes it.
 */
const ADDRESS = String.raw`\((?:<[^>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+"[^"]*")?\)`;
/** `![alt](address)`. */
const IMAGE = new RegExp(String.raw`!\[[^\]]*\]${ADDRESS}`, 'g');
/** `[text](address)`: the text stays, the address goes. */
const LINK = new RegExp(String.raw`\[([^\]]+)\]${ADDRESS}`, 'g');
/**
 * `[text][label]`, `[text][]` and `[text]`, a link to an address given elsewhere in the story:
 * the text stays. A picture so linked goes.
 */
const REFERENCE = /(!?)\[([^\]]+)\](?:\[([^\]]*)\])?/g;
/** `[label]: address "title"`, where such a link's address is given: the website shows none of it. */
const DEFINITION =
  /^ {0,3}\[([^\]\n]+)\]:[ \t]*(?:<[^>\n]*>|\S+)(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?[ \t]*$/gm;
/**
 * HTML the website never shows: comments, which its editors leave each other, and what a
 * script, a style or an embed holds. One left open hides the rest, as it does in a browser.
 */
const HIDDEN =
  /<!--[\s\S]*?(?:-->|$)|<(script|style|noscript|template|iframe|object)\b[\s\S]*?(?:<\/\1\s*>|$)/gi;
/** A tag, which may run over several lines, though not across a blank one. */
const TAG = /<\/?[a-z][a-z0-9-]*(?=[\s/>])(?:[^<>\n]|\n(?![ \t]*\n))*>/gi;
/** `<https://…>` or `<name@host>`: an address the website shows as it is. */
const AUTOLINK = /<([a-z][a-z0-9+.-]{1,31}:[^\s<>]*|[\w.!#$%&'*+/=?^`{|}~-]+@[a-z0-9.-]+)>/gi;
const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
/** A backslash-escaped mark, `\*`. */
const ESCAPED = /\\([\\`*_{}[\]()#+\-.!>~|])/g;
/** Escaped marks wait in the Private Use Area while the marks around them are taken out. */
const SET_ASIDE = 0xe000;
const SET_ASIDE_CHARS = /[-]/g;
const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/**
 * A story written in Markdown, as the text the app shows: paragraphs separated by a blank line,
 * which is how the app's article page splits them (article_screen.dart).
 *
 * The app sets the text as it is, so the Markdown's marks would show as stray asterisks and
 * hashes. Emphasis, headings and quotes keep their words; a link keeps its text; a list keeps
 * its items, bulleted; pictures inside the story are left out, since the app's page shows the
 * cover alone.
 *
 * Some stories are HTML instead: the match reports the website's admin drafts for its editors
 * are `<p>…</p>` paragraphs on one line (matchNews.ts in the website's code). Each paragraph and
 * list item keeps its own line, and the tags go.
 *
 * What the website does not show stays out of the app too: HTML comments, the insides of
 * scripts and styles, and the lines that give a reference link its address.
 */
export function storyText(markdown: string): string {
  const defined = new Set<string>();
  const lines = markdown
    .replace(/\r\n?/g, '\n')
    .replace(HIDDEN, '')
    .replace(DEFINITION, (_, label: string) => {
      defined.add(labelKey(label));
      return '';
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<\/(?:p|div|h[1-6]|blockquote|ul|ol|section|article)>/gi, '\n\n')
    // Before the story is cut into lines, since a tag may run over several.
    .replace(TAG, '')
    .split('\n')
    .map((line) => {
      if (RULE.test(line)) return '';
      const text = line
        // An escaped mark is a character, not a mark: set aside until the marks are gone.
        .replace(ESCAPED, (_, c: string) => String.fromCharCode(SET_ASIDE + c.charCodeAt(0)))
        .replace(IMAGE, '')
        .replace(LINK, '$1')
        .replace(AUTOLINK, '$1')
        .replace(REFERENCE, (whole, picture: string, words: string, label?: string) =>
          // Without an address given for it, it is not a link, and the website shows it as typed.
          defined.has(labelKey(label || words)) ? (picture ? '' : words) : whole,
        )
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s{0,3}>\s?/, '')
        .replace(/^\s*[-*+]\s+/, '• ')
        .replace(/(\*\*|__)(?=\S)(.*?\S)\1/g, '$2')
        .replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, '$1$2')
        .replace(/~~(?=\S)(.*?\S)~~/g, '$1')
        .replace(/`([^`]*)`/g, '$1')
        .replace(SET_ASIDE_CHARS, (c) => String.fromCharCode(c.charCodeAt(0) - SET_ASIDE));
      return decodeEntities(text)
        .replace(/\u00a0/g, ' ')
        .trim();
    });
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** A reference link's label as Markdown matches it: whatever its case and spacing. */
function labelKey(label: string): string {
  return label.trim().replace(/\s+/g, ' ').toLowerCase();
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith('#')) {
      const code =
        name[1] === 'x' || name[1] === 'X'
          ? parseInt(name.slice(2), 16)
          : Number(name.slice(1));
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}
