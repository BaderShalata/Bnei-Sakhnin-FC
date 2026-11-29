import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import styles from '../../dashboard.module.css';
import content from '../../content/content.module.css';
import { AppealControls } from './appeal-controls';

/**
 * The appeal queue — open first, oldest first.
 *
 * Overturning here actually reverses the original decision through the same moderation
 * paths that made it; the note typed into the controls is the reply the supporter reads.
 */
export default async function AppealsPage() {
  await requirePermission('community.moderate');
  const appeals = await apiFetch<ApiOk<'/admin/community/appeals'>>(
    '/admin/community/appeals',
  );

  return (
    <>
      <h1 className={styles.heading}>Appeals</h1>
      <p className={styles.muted}>
        One appeal per decision, ever — answering it here is the answer.{' '}
        <Link href="/community">Moderation queue</Link> ·{' '}
        <Link href="/community/suspensions">Suspensions</Link>
      </p>

      {!appeals.ok ? (
        <p className={styles.muted}>Could not load appeals: {appeals.error.message}</p>
      ) : appeals.data.length === 0 ? (
        <p className={styles.muted}>Nothing waiting.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Decision appealed</th>
              <th>The supporter’s case</th>
              <th>Answer</th>
            </tr>
          </thead>
          <tbody>
            {appeals.data.map((appeal) => (
              <tr key={appeal.id}>
                <td style={{ maxWidth: '20rem' }}>
                  {appeal.decision.action}
                  <br />
                  <span className={styles.muted}>{appeal.decision.reason}</span>
                  <br />
                  <span className={styles.muted}>
                    {new Date(appeal.decision.decidedAt).toLocaleString('en-GB')}
                  </span>
                </td>
                <td style={{ maxWidth: '28rem' }}>
                  {appeal.body}
                  <br />
                  <span className={styles.muted}>
                    {appeal.appellant ?? '(account gone)'} ·{' '}
                    {new Date(appeal.createdAt).toLocaleString('en-GB')}
                  </span>
                </td>
                <td>
                  <AppealControls appealId={appeal.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
