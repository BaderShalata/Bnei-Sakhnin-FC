'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';

import { ImageField } from '../content/image-field';
import { useFormFields, useFormFlag } from '@/lib/use-form-fields';
import { savePlayer, type SaveState } from './actions';
import styles from '../content/content.module.css';

const LOCALES = [
  { code: 'ar', label: 'العربية', dir: 'rtl' as const },
  { code: 'he', label: 'עברית', dir: 'rtl' as const },
  { code: 'en', label: 'English', dir: 'ltr' as const },
];

const POSITIONS = ['goalkeeper', 'defender', 'midfielder', 'forward'];

interface Translation {
  locale: string;
  fullName: string;
  shortName: string;
  biography: string | null;
}

interface Props {
  player?: {
    id: string;
    slug: string;
    version: number;
    position: string;
    squadNumber: number | null;
    nationality: string | null;
    heightCm: number | null;
    dateOfBirth: string | null;
    isActive: boolean;
    photo?: { id: string; url: string } | null;
    translations: Translation[];
  };
}

const initial: SaveState = {};

export function PlayerEditor({ player }: Props) {
  const [state, formAction, pending] = useActionState(savePlayer, initial);
  const [activeLocale, setActiveLocale] = useState('ar'); // Arabic first
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const find = (locale: string) => player?.translations.find((t) => t.locale === locale);

  // Controlled, so a rejected submit does not erase what was typed — see useFormFields.
  const fields = useFormFields({
    slug: player?.slug ?? '',
    position: player?.position ?? 'midfielder',
    squadNumber: player?.squadNumber != null ? String(player.squadNumber) : '',
    nationality: player?.nationality ?? '',
    heightCm: player?.heightCm != null ? String(player.heightCm) : '',
    dateOfBirth: player?.dateOfBirth ?? '',
    ...Object.fromEntries(
      LOCALES.flatMap((locale) => [
        [`fullName_${locale.code}`, find(locale.code)?.fullName ?? ''],
        [`shortName_${locale.code}`, find(locale.code)?.shortName ?? ''],
        [`biography_${locale.code}`, find(locale.code)?.biography ?? ''],
      ]),
    ),
  });
  const active = useFormFlag('isActive', player?.isActive ?? true);

  if (state.savedId && !player) router.replace(`/squad/${state.savedId}`);

  return (
    <form action={formAction} className={styles.editor}>
      <input type="hidden" name="id" value={player?.id ?? ''} />
      {/* The version the editor loaded, so a concurrent save is refused rather than
          silently overwritten. */}
      <input type="hidden" name="version" value={player?.version ?? 0} />

      <div className={styles.metaRow}>
        <label className={styles.field}>
          <span className={styles.label}>Slug</span>
          <input
            {...fields.bind('slug')}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            className={styles.input}
          />
          <span className={styles.hint}>Appears in the URL. Permanent once shared.</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Position</span>
          <select {...fields.bind('position')} className={styles.input}>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.metaRow}>
        <label className={styles.field}>
          <span className={styles.label}>Squad number</span>
          <input
            {...fields.bind('squadNumber')}
            type="number"
            min={1}
            max={99}
            className={styles.input}
          />
          <span className={styles.hint}>Must be free among active players.</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Nationality</span>
          <input
            {...fields.bind('nationality')}
            maxLength={2}
            placeholder="IL"
            className={styles.input}
          />
          <span className={styles.hint}>Two-letter country code.</span>
        </label>
      </div>

      <div className={styles.metaRow}>
        <label className={styles.field}>
          <span className={styles.label}>Height (cm)</span>
          <input
            {...fields.bind('heightCm')}
            type="number"
            min={140}
            max={230}
            className={styles.input}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Date of birth</span>
          <input {...fields.bind('dateOfBirth')} type="date" className={styles.input} />
        </label>
      </div>

      {/* The same upload control the article editor uses, so a player photo is verified
          and alt-texted like any other image rather than being a pasted URL. */}
      <ImageField
        name="photoAssetId"
        initialUrl={player?.photo?.url ?? null}
        initialAssetId={player?.photo?.id ?? null}
        onBusyChange={setUploading}
      />

      <label className={styles.checkbox}>
        <input {...active.props} />
        Currently in the squad
      </label>

      <div className={styles.tabs} role="tablist" aria-label="Language">
        {LOCALES.map((locale) => {
          const translated = Boolean(fields.values[`fullName_${locale.code}`]);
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
              <span className={translated ? styles.dotPresent : styles.dotMissing} />
            </button>
          );
        })}
      </div>

      {/* Panes stay mounted, so switching language never discards typed text. */}
      {LOCALES.map((locale) => (
        <div
          key={locale.code}
          hidden={activeLocale !== locale.code}
          dir={locale.dir}
          className={styles.pane}
        >
          <label className={styles.field}>
            <span className={styles.label}>Full name</span>
            <input
              {...fields.bind(`fullName_${locale.code}`)}
              className={styles.input}
              maxLength={120}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Short name</span>
            <input
              {...fields.bind(`shortName_${locale.code}`)}
              className={styles.input}
              maxLength={60}
            />
            <span className={styles.hint} dir="auto">
              Shown on team sheets and scorelines, where space is tight.
            </span>
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Biography</span>
            <textarea
              {...fields.bind(`biography_${locale.code}`)}
              className={styles.textarea}
              rows={6}
            />
          </label>
        </div>
      ))}

      <p role="alert" aria-live="polite" className={styles.error}>
        {state.error ?? ''}
      </p>

      <div className={styles.actions}>
        <button type="submit" className={styles.primaryButton} disabled={pending || uploading}>
          {uploading
            ? 'Waiting for upload…'
            : pending
              ? 'Saving…'
              : player
                ? 'Save changes'
                : 'Add player'}
        </button>
        {state.savedId && player && <span className={styles.saved}>Saved</span>}
      </div>
    </form>
  );
}
