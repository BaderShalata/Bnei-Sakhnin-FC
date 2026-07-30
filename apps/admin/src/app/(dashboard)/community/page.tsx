import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import { ReportActions } from './moderation-controls';

interface QueueItem {
  reportId: string;
  reason: string;
  detail: string | null;
  reportedAt: string;
  reportCount: number;
  kind: 'post' | 'comment';
  contentId: string;
  body: string;
  status: string;
  author: { id: string; name: string };
  priorActions: number;
}

/**
 * The moderation queue.
 *
 * This screen exists before the community it moderates, because the plan makes that a launch
 * gate rather than a follow-up: "do not launch without named moderators and a rota. Flag stays
 * off until staffed." The feature flag is what the club turns on once the rota is real, and
 * this page is what makes turning it on defensible.
 *
 * Deliberately reachable when the community flag is off. A moderator has to be able to work
 * the queue *after* the feed has been pulled during an incident — which is exactly the moment
 * there is most in it.
 */
export default async function CommunityPage() {
  await requirePermission('community.moderate');

  const queue = await apiFetch<QueueItem[]>('/admin/community/queue');

  return (
    <>
      <h1 className={styles.heading}>Moderation</h1>
      <p className={styles.muted}>
        Most-reported first. Every decision needs a reason — it is the record that answers “who
        took this down and on what grounds” weeks later.{' '}
        <Link href="/community/suspensions">Suspensions</Link> ·{' '}
        <Link href="/community/words">Blocked words</Link>
      </p>

      {!queue.ok ? (
        <p className={styles.muted}>Could not load the queue: {queue.error.message}</p>
      ) : queue.data.length === 0 ? (
        <p className={styles.muted}>Nothing waiting.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Reported</th>
              <th>Content</th>
              <th>Author</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            {queue.data.map((item) => (
              <tr key={item.reportId}>
                <td>
                  {item.reason}
                  <br />
                  <span className={styles.muted}>
                    {/* Distinct supporters, not raw reports: one supporter reporting the same
                        post ten times is one report, by a unique index. */}
                    {item.reportCount} {item.reportCount === 1 ? 'report' : 'reports'} ·{' '}
                    {new Date(item.reportedAt).toLocaleString('en-GB')}
                  </span>
                  {item.detail ? (
                    <>
                      <br />
                      <span className={styles.muted}>{item.detail}</span>
                    </>
                  ) : null}
                </td>
                <td style={{ maxWidth: '28rem' }}>
                  <span className={styles.muted}>{item.kind}</span>
                  <br />
                  {item.body}
                  {item.status !== 'visible' ? (
                    <>
                      <br />
                      <span className={styles.muted}>already {item.status}</span>
                    </>
                  ) : null}
                </td>
                <td>
                  {item.author.name}
                  {item.priorActions > 0 ? (
                    <>
                      <br />
                      {/* Context, not a verdict — but a moderator seeing a fourth offence
                          should know it is a fourth. */}
                      <span className={styles.muted}>
                        {item.priorActions} previous{' '}
                        {item.priorActions === 1 ? 'action' : 'actions'}
                      </span>
                    </>
                  ) : null}
                </td>
                <td>
                  <ReportActions
                    reportId={item.reportId}
                    kind={item.kind}
                    contentId={item.contentId}
                    authorId={item.author.id}
                    status={item.status}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
