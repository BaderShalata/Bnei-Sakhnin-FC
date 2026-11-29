'use client';

import { useTransition, useState } from 'react';
import { setArticleStatus } from './actions';
import styles from './content.module.css';

type Status = 'draft' | 'scheduled' | 'published' | 'archived';

/**
 * Turns a `datetime-local` value into an ISO instant.
 *
 * `datetime-local` yields a bare wall-clock string with no zone — "2026-08-01T19:00". The
 * `Date` constructor reads that in the browser's own timezone, which is exactly what the
 * editor meant: they typed the time they want it to appear in Sakhnin, not in UTC.
 */
function toInstant(local: string): string {
  return new Date(local).toISOString();
}

/** The inverse, for pre-filling the field with a time already chosen. */
function toLocalField(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StatusButtons({
  id,
  status,
  publishedAt,
}: {
  id: string;
  status: Status;
  publishedAt: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [when, setWhen] = useState(() =>
    status === 'scheduled' && publishedAt ? toLocalField(publishedAt) : '',
  );

  const change = (next: Status, publishAt?: string) => {
    setError(null);
    startTransition(async () => {
      const result = await setArticleStatus(id, next, publishAt);
      if (result.error) setError(result.error);
      else setPicking(false);
    });
  };

  const schedule = () => {
    if (!when) {
      setError('Pick a date and time first.');
      return;
    }
    change('scheduled', toInstant(when));
  };

  return (
    <div className={styles.actions}>
      {status === 'scheduled' && publishedAt && (
        <span className={styles.scheduledFor}>
          Goes out{' '}
          {new Date(publishedAt).toLocaleString('en-GB', {
            dateStyle: 'short',
            // No seconds. Nothing is scheduled to the second, and showing `:00` invites
            // the reader to check a digit that carries no information.
            timeStyle: 'short',
          })}
        </span>
      )}

      {status === 'published' ? (
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={pending}
          onClick={() => change('draft')}
        >
          Unpublish
        </button>
      ) : (
        <>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={pending}
            onClick={() => change('published')}
          >
            {pending ? 'Working…' : 'Publish now'}
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={pending}
            onClick={() => setPicking((open) => !open)}
          >
            {status === 'scheduled' ? 'Reschedule' : 'Schedule…'}
          </button>
          {/* Cancelling a schedule returns the article to draft rather than publishing it.
              An editor who changes their mind about *when* has usually not decided it
              should go out now instead. */}
          {status === 'scheduled' && (
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={pending}
              onClick={() => change('draft')}
            >
              Cancel schedule
            </button>
          )}
        </>
      )}

      {picking && (
        <div className={styles.scheduleForm}>
          {/* A visible label, not an aria-label. A hidden one helps a screen reader and
              nobody else; this field needs to say which time it wants. */}
          <label className={styles.scheduleLabel}>
            Publish at
            <input
              type="datetime-local"
              value={when}
              onChange={(event) => setWhen(event.target.value)}
            />
          </label>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={pending}
            onClick={schedule}
          >
            {pending ? 'Working…' : 'Confirm'}
          </button>
        </div>
      )}

      {error && (
        <span role="alert" className={styles.inlineError}>
          {error}
        </span>
      )}
    </div>
  );
}
