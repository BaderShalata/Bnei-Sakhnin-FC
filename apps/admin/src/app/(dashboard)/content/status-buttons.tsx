'use client';

import { useTransition, useState } from 'react';
import { setArticleStatus } from './actions';
import styles from './content.module.css';

export function StatusButtons({
  id,
  status,
}: {
  id: string;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const change = (next: 'draft' | 'published' | 'archived') => {
    setError(null);
    startTransition(async () => {
      const result = await setArticleStatus(id, next);
      if (result.error) setError(result.error);
    });
  };

  return (
    <div className={styles.actions}>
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
        <button
          type="button"
          className={styles.primaryButton}
          disabled={pending}
          onClick={() => change('published')}
        >
          {pending ? 'Working…' : 'Publish'}
        </button>
      )}
      {error && (
        <span role="alert" className={styles.inlineError}>
          {error}
        </span>
      )}
    </div>
  );
}
