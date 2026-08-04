import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';

export default async function SquadPage() {
  await requirePermission('player.manage');
  // The row type comes from the contract, not a hand-declared guess: rename a field in
  // the API and this page stops compiling instead of quietly rendering blanks.
  const result = await apiFetch<ApiOk<'/admin/squad/players'>>('/admin/squad/players');

  if (!result.ok) {
    return (
      <>
        <h1 className={styles.heading}>Squad</h1>
        <div className={content.errorBox} role="alert">
          <p>Could not load the squad: {result.error.message}</p>
          <Link href="/squad">Try again</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={content.header}>
        <h1 className={styles.heading}>Squad</h1>
        <Link href="/squad/new" className={content.primaryLink}>
          Add player
        </Link>
      </div>

      {result.data.length === 0 ? (
        <p className={styles.muted}>No players yet.</p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Position</th>
                <th>Languages</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((player) => (
                <tr key={player.id}>
                  <td>{player.squadNumber ?? '—'}</td>
                  <td>
                    <Link href={`/squad/${player.id}`} className={content.titleLink}>
                      {player.name}
                    </Link>
                    <div className={content.slug}>{player.slug}</div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{player.position}</td>
                  <td>
                    <span className={content.locales}>
                      {['ar', 'he', 'en'].map((locale) => (
                        <span
                          key={locale}
                          className={
                            player.locales.includes(locale)
                              ? content.localePresent
                              : content.localeMissing
                          }
                          title={
                            player.locales.includes(locale)
                              ? `${locale.toUpperCase()} translated`
                              : `${locale.toUpperCase()} missing`
                          }
                        >
                          {locale}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`${content.status} ${player.isActive ? content.published : content.archived}`}
                    >
                      {player.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
