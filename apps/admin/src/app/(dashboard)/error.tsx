'use client';

import styles from './dashboard.module.css';
import content from './content/content.module.css';

/**
 * What an operator sees when a *page* fails.
 *
 * Not the API-outage case — that is caught in the layout, because a segment boundary
 * cannot catch an error thrown by its own layout (see `(dashboard)/layout.tsx`). This
 * covers a single page failing while the shell around it is fine, which is why it renders
 * inside the shell rather than replacing it.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <h1 className={styles.heading}>Something went wrong</h1>
      <div className={content.errorBox} role="alert">
        <p>
          This page could not be loaded. The rest of the admin is unaffected — you are still
          signed in.
        </p>
        <button type="button" onClick={reset} className={content.primaryLink}>
          Try again
        </button>
      </div>
    </>
  );
}
