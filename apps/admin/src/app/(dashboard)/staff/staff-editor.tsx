'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';

import { ImageField } from '../content/image-field';
import { useFormFields, useFormFlag } from '@/lib/use-form-fields';
import { saveStaff, type SaveState } from './actions';
import styles from '../content/content.module.css';

const LOCALES = [
  { code: 'ar', label: 'العربية', dir: 'rtl' as const },
  { code: 'he', label: 'עברית', dir: 'rtl' as const },
  { code: 'en', label: 'English', dir: 'ltr' as const },
];

/** Matches the enum the API accepts. Anything else is rejected server-side. */
const ROLES = [
  'head_coach',
  'assistant_coach',
  'goalkeeping_coach',
  'fitness_coach',
  'physiotherapist',
  'analyst',
  'manager',
];

interface Translation {
  locale: string;
  fullName: string;
  roleName: string;
}

interface Props {
  staff?: {
    id: string;
    slug: string;
    role: string;
    sortOrder: number;
    isActive: boolean;
    photo?: { id: string; url: string } | null;
    translations: Translation[];
  };
}

const initial: SaveState = {};

export function StaffEditor({ staff }: Props) {
  const [state, formAction, pending] = useActionState(saveStaff, initial);
  const [activeLocale, setActiveLocale] = useState('ar'); // Arabic first
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const find = (locale: string) => staff?.translations.find((t) => t.locale === locale);

  // Controlled, so a rejected submit does not take the typed text with it — see
  // useFormFields for why React would otherwise blank the form.
  const fields = useFormFields({
    slug: staff?.slug ?? '',
    role: staff?.role ?? 'assistant_coach',
    sortOrder: String(staff?.sortOrder ?? 0),
    ...Object.fromEntries(
      LOCALES.flatMap((locale) => [
        [`fullName_${locale.code}`, find(locale.code)?.fullName ?? ''],
        [`roleName_${locale.code}`, find(locale.code)?.roleName ?? ''],
      ]),
    ),
  });
  const active = useFormFlag('isActive', staff?.isActive ?? true);

  if (state.savedId && !staff) router.replace(`/staff/${state.savedId}`);

  return (
    <form action={formAction} className={styles.editor}>
      <input type="hidden" name="id" value={staff?.id ?? ''} />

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
          <span className={styles.label}>Role</span>
          <select {...fields.bind('role')} className={styles.input}>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
          {/* The enum decides grouping and ordering; the words a supporter reads come
              from the translated role title below. They are not the same thing. */}
          <span className={styles.hint}>
            Groups the staff list. The displayed title is translated per language.
          </span>
        </label>
      </div>

      <div className={styles.metaRow}>
        <label className={styles.field}>
          <span className={styles.label}>Sort order</span>
          <input
            {...fields.bind('sortOrder')}
            type="number"
            min={0}
            max={99}
            className={styles.input}
          />
          <span className={styles.hint}>Lower appears first. Ties fall back to name.</span>
        </label>
      </div>

      {/* The same control the article and player editors use, so a staff photo is
          magic-number verified and alt-texted like any other image rather than being a
          URL somebody pasted. */}
      <ImageField
        name="photoAssetId"
        initialUrl={staff?.photo?.url ?? null}
        initialAssetId={staff?.photo?.id ?? null}
        onBusyChange={setUploading}
      />

      <label className={styles.checkbox}>
        <input {...active.props} />
        Currently on the staff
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
            <span className={styles.label}>Role title</span>
            <input
              {...fields.bind(`roleName_${locale.code}`)}
              className={styles.input}
              maxLength={80}
            />
            <span className={styles.hint} dir="auto">
              What supporters read — “المدرب الرئيسي”, “Head Coach”. Translated, not
              copied from the role above.
            </span>
          </label>
        </div>
      ))}

      <p role="alert" aria-live="polite" className={styles.error}>
        {state.error ?? ''}
      </p>

      <div className={styles.actions}>
        {/* Blocked while an upload is in flight, or the record saves with the previous
            photo while the editor believes the new one attached. */}
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={pending || uploading}
        >
          {uploading
            ? 'Waiting for upload…'
            : pending
              ? 'Saving…'
              : staff
                ? 'Save changes'
                : 'Add staff member'}
        </button>
        {state.savedId && staff && <span className={styles.saved}>Saved</span>}
      </div>
    </form>
  );
}
