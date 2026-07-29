'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useFormFields, useFormFlag } from '@/lib/use-form-fields';
import { saveArticle, type SaveState } from './actions';
import { ImageField } from './image-field';
import styles from './content.module.css';

const LOCALES = [
  { code: 'ar', label: 'العربية', dir: 'rtl' as const },
  { code: 'he', label: 'עברית', dir: 'rtl' as const },
  { code: 'en', label: 'English', dir: 'ltr' as const },
];

interface Translation {
  locale: string;
  title: string;
  summary: string | null;
  body: string;
}

interface Props {
  article?: {
    id: string;
    slug: string;
    version: number;
    isFeatured: boolean;
    categorySlug: string | null;
    coverImage?: { id: string; url: string } | null;
    translations: Translation[];
  };
  categories: { slug: string; names: Record<string, string> }[];
}

const initial: SaveState = {};

export function ArticleEditor({ article, categories }: Props) {
  const [state, formAction, pending] = useActionState(saveArticle, initial);
  const [activeLocale, setActiveLocale] = useState('ar'); // Arabic first
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const find = (locale: string) => article?.translations.find((t) => t.locale === locale);

  // Controlled, so a rejected submit does not erase the article. This matters most here:
  // a body field can hold a thousand words in three languages, and React blanks
  // uncontrolled fields inside a <form action> once the action returns — including when
  // it returns a validation error.
  const fields = useFormFields({
    slug: article?.slug ?? '',
    categorySlug: article?.categorySlug ?? '',
    ...Object.fromEntries(
      LOCALES.flatMap((locale) => [
        [`title_${locale.code}`, find(locale.code)?.title ?? ''],
        [`summary_${locale.code}`, find(locale.code)?.summary ?? ''],
        [`body_${locale.code}`, find(locale.code)?.body ?? ''],
      ]),
    ),
  });
  const featured = useFormFlag('isFeatured', article?.isFeatured ?? false);

  if (state.savedId && !article) {
    router.replace(`/content/${state.savedId}`);
  }

  return (
    <form action={formAction} className={styles.editor}>
      <input type="hidden" name="id" value={article?.id ?? ''} />
      {/* The version the editor loaded. If the row has moved on, the API rejects the save
          rather than letting this overwrite another editor's work. */}
      <input type="hidden" name="version" value={article?.version ?? 0} />

      <div className={styles.metaRow}>
        <label className={styles.field}>
          <span className={styles.label}>Slug</span>
          <input
            {...fields.bind('slug')}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Lowercase words separated by single hyphens"
            className={styles.input}
          />
          <span className={styles.hint}>Appears in the URL. Permanent once shared.</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Category</span>
          <select {...fields.bind('categorySlug')} className={styles.input}>
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.names.en ?? c.slug}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ImageField
        initialUrl={article?.coverImage?.url ?? null}
        initialAssetId={article?.coverImage?.id ?? null}
        onBusyChange={setUploading}
      />

      <label className={styles.checkbox}>
        <input {...featured.props} />
        Feature this article
      </label>

      {/* Arabic first, and the tab order is the club's language order, not alphabetical. */}
      <div className={styles.tabs} role="tablist" aria-label="Language">
        {LOCALES.map((locale) => {
          const translated = Boolean(fields.values[`title_${locale.code}`]);
          return (
            <button
              key={locale.code}
              type="button"
              role="tab"
              aria-selected={activeLocale === locale.code}
              className={`${styles.tab} ${activeLocale === locale.code ? styles.tabActive : ''}`}
              onClick={() => setActiveLocale(locale.code)}
            >
              {locale.label}
              <span
                className={translated ? styles.dotPresent : styles.dotMissing}
                aria-label={translated ? 'translated' : 'not translated'}
              />
            </button>
          );
        })}
      </div>

      {/* Every locale stays mounted. Switching tabs must not discard what was typed in
          another language — losing an hour of Arabic because someone clicked "English"
          is exactly the kind of thing that makes people stop using a CMS. */}
      {LOCALES.map((locale) => (
        <div
          key={locale.code}
          hidden={activeLocale !== locale.code}
          dir={locale.dir}
          className={styles.pane}
        >
          <label className={styles.field}>
            <span className={styles.label}>Title</span>
            <input
              {...fields.bind(`title_${locale.code}`)}
              className={styles.input}
              maxLength={200}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Summary</span>
            <input
              {...fields.bind(`summary_${locale.code}`)}
              className={styles.input}
              maxLength={400}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Body</span>
            <textarea
              {...fields.bind(`body_${locale.code}`)}
              className={styles.textarea}
              rows={16}
            />
          </label>

          {/* dir="auto" so this English hint stays left-to-right inside an RTL pane.
              Without it the full stop jumps to the front of the sentence. */}
          <p className={styles.hint} dir="auto">
            Leave every field in a language blank to publish without that translation. Readers
            will see the Arabic version, labelled as such.
          </p>
        </div>
      ))}

      <p role="alert" aria-live="polite" className={styles.error}>
        {state.error ?? ''}
      </p>

      <div className={styles.actions}>
        {/* Saving is blocked while an upload is in flight. Otherwise the article can be
            saved with the previous image — or none — while the editor believes the new
            one attached, which is the legacy admin's defect in a new place. */}
        <button type="submit" className={styles.primaryButton} disabled={pending || uploading}>
          {uploading
            ? 'Waiting for upload…'
            : pending
              ? 'Saving…'
              : article
                ? 'Save changes'
                : 'Create draft'}
        </button>
        {state.savedId && article && <span className={styles.saved}>Saved</span>}
      </div>
    </form>
  );
}
