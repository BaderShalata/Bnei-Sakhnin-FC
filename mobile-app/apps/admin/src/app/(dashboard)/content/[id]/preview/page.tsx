import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { getArticle } from '@/lib/content';
import { notFound } from 'next/navigation';
import styles from '../../content.module.css';
import preview from './preview.module.css';

const LOCALES = [
  { code: 'ar', label: 'العربية', dir: 'rtl' as const },
  { code: 'he', label: 'עברית', dir: 'rtl' as const },
  { code: 'en', label: 'English', dir: 'ltr' as const },
];

/**
 * How an article will read, before anyone can read it.
 *
 * The point is not a pixel-accurate rendering of the phone — it is the two things that only
 * become obvious when the words are laid out: whether a translation is missing, and whether
 * an Arabic or Hebrew paragraph actually reads right-to-left rather than merely being
 * stored that way. Both are cheap to fix before publishing and embarrassing afterwards.
 *
 * This deliberately shows the *fallback the supporter would get* rather than an empty
 * column, because that is what they will actually see, and labels it — an unlabelled
 * fallback looks like a translation that exists.
 */
export default async function PreviewArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ locale?: string }>;
}) {
  await requirePermission('article.read');
  const { id } = await params;
  const { locale: requested } = await searchParams;

  const article = await getArticle(id);
  if (!article.ok) notFound();

  const locale = LOCALES.find((l) => l.code === requested) ?? LOCALES[0]!;
  const exact = article.data.translations.find((t) => t.locale === locale.code);

  // The same fallback order the API uses: requested, then Arabic, Hebrew, English, then
  // whatever exists. Reproduced here rather than imported because the admin must show what
  // the supporter gets, and diverging from it would make this preview a lie.
  const fallback =
    exact ??
    ['ar', 'he', 'en']
      .map((code) => article.data.translations.find((t) => t.locale === code))
      .find(Boolean) ??
    article.data.translations[0];

  // The direction comes from the translation actually being shown, not from the language
  // that was asked for. Rendering an Arabic fallback inside an LTR column puts the full
  // stop at the front of every sentence — which is a rendering bug in the preview, not
  // something the app does, and a preview that invents defects is worse than none.
  const served = LOCALES.find((l) => l.code === fallback?.locale) ?? locale;

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.heading ?? ''}>Preview</h1>
        <Link href={`/content/${id}`} className={styles.primaryLink}>
          Back to editing
        </Link>
      </div>

      <p className={preview.status}>
        {article.data.status}
        {article.data.publishedAt
          ? ` · ${new Date(article.data.publishedAt).toLocaleString('en-GB', {
              dateStyle: 'short',
              timeStyle: 'short',
            })}`
          : ' · no publish time set'}
      </p>

      <div className={styles.tabs} role="tablist" aria-label="Language">
        {LOCALES.map((option) => (
          <Link
            key={option.code}
            href={`/content/${id}/preview?locale=${option.code}`}
            role="tab"
            aria-selected={option.code === locale.code}
            className={`${styles.tab} ${option.code === locale.code ? styles.tabActive : ''}`}
          >
            {option.label}
            <span
              className={
                article.data.translations.some((t) => t.locale === option.code)
                  ? styles.dotPresent
                  : styles.dotMissing
              }
            />
          </Link>
        ))}
      </div>

      {!fallback ? (
        <div className={styles.errorBox} role="alert">
          <p>
            This article has no translation in any language, so there is nothing a supporter
            could read. It cannot be published in this state.
          </p>
        </div>
      ) : (
        <article className={preview.page} dir={served.dir} lang={served.code}>
          {!exact && (
            // Said out loud, in the same words the app uses, rather than silently showing
            // another language and letting the editor think the translation exists.
            <p className={preview.fallbackNote} dir="auto">
              Not available in {locale.label} — a supporter choosing this language would be
              shown the {fallback.locale.toUpperCase()} version, labelled as such.
            </p>
          )}

          {article.data.coverImage && (
            /* A signed storage URL, not a known host, so next/image cannot optimise it
               without a wildcard remote pattern that would weaken the config for every
               other image on the site. */
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={preview.cover}
              src={article.data.coverImage.url}
              alt={article.data.coverImage.altText ?? ''}
            />
          )}
          {article.data.coverImage && !article.data.coverImage.altText && (
            <p className={preview.warning} dir="auto">
              This cover image has no alternative text, so it is invisible to a supporter using
              a screen reader.
            </p>
          )}

          <h2 className={preview.title}>{fallback.title}</h2>
          {fallback.summary && <p className={preview.summary}>{fallback.summary}</p>}

          {/* Split on blank lines and rendered as text nodes. The body is authored as plain
              text and React escapes it, so an article can never inject markup into the
              admin — a preview that renders raw HTML is a stored-XSS surface aimed at the
              one browser holding an editor's session. */}
          {fallback.body.split(/\n\s*\n/).map((paragraph, index) => (
            <p key={index} className={preview.paragraph}>
              {paragraph}
            </p>
          ))}
        </article>
      )}
    </>
  );
}
