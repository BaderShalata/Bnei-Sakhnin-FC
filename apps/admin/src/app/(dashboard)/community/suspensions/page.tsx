import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../../dashboard.module.css';
import content from '../../content/content.module.css';
import { LiftSuspensionButton } from '../moderation-controls';

interface Suspension {
  userId: string;
  name: string;
  reason: string;
  until: string | null;
  since: string;
}

/**
 * Who is currently barred from posting, and why.
 *
 * A suspension does not touch the account: a suspended supporter can still buy a ticket and
 * read the news. Barring somebody from the club entirely is a much heavier decision, and one
 * a community moderator should not be able to make by accident.
 */
export default async function SuspensionsPage() {
  await requirePermission('community.moderate');

  const suspensions = await apiFetch<Suspension[]>('/admin/community/suspensions');

  return (
    <>
      <h1 className={styles.heading}>Suspensions</h1>
      <p className={styles.muted}>
        Posting only. A suspended supporter can still buy a ticket and read the news.{' '}
        <Link href="/community">← Moderation</Link>
      </p>

      {!suspensions.ok ? (
        <p className={styles.muted}>Could not load: {suspensions.error.message}</p>
      ) : suspensions.data.length === 0 ? (
        <p className={styles.muted}>Nobody is suspended.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Supporter</th>
              <th>Reason</th>
              <th>Until</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {suspensions.data.map((s) => (
              <tr key={s.userId}>
                <td>
                  {s.name}
                  <br />
                  <span className={styles.muted}>
                    since {new Date(s.since).toLocaleDateString('en-GB')}
                  </span>
                </td>
                <td>{s.reason}</td>
                <td>
                  {/* "Indefinite" said plainly. A blank cell reads as a missing value, and the
                      difference between "until Friday" and "for ever" is the whole substance
                      of the decision. */}
                  {s.until ? new Date(s.until).toLocaleDateString('en-GB') : 'Indefinite'}
                </td>
                <td className={content.actions}>
                  <LiftSuspensionButton userId={s.userId} name={s.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
