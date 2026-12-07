'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import styles from './content/content.module.css';

/**
 * Delete, in two steps: the first click asks, naming the thing, and only the second deletes.
 * Asked inline rather than in a browser `confirm()`, so the question sits beside the row it
 * is about and says what happens to it.
 */
export function ConfirmDelete({
  id,
  name,
  note,
  action,
  after,
}: {
  id: string;
  /** What is being deleted, as the editor knows it. */
  name: string;
  /** What deleting it does, in a sentence. */
  note: string;
  action: (id: string) => Promise<{ error?: string }>;
  /** Where to go once it is gone, when the page itself was about it. */
  after?: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const remove = () =>
    start(async () => {
      setError(null);
      const result = await action(id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setAsking(false);
      if (after) router.push(after);
    });

  if (!asking) {
    return (
      <button type="button" className={styles.dangerButton} onClick={() => setAsking(true)}>
        Delete
      </button>
    );
  }

  return (
    <span className={styles.actions} role="group" aria-label={`Delete ${name}`}>
      <span className={styles.confirmText}>
        Delete <strong>“{name}”</strong>? {note}
      </span>
      <button
        type="button"
        className={styles.dangerConfirm}
        disabled={pending}
        onClick={remove}
      >
        {pending ? 'Deleting…' : 'Yes, delete'}
      </button>
      <button
        type="button"
        className={styles.secondaryButton}
        disabled={pending}
        onClick={() => {
          setAsking(false);
          setError(null);
        }}
      >
        Cancel
      </button>
      {error && (
        <span role="alert" className={styles.inlineError}>
          {error}
        </span>
      )}
    </span>
  );
}
