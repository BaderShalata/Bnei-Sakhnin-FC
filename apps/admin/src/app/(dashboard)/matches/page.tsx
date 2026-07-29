import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';

interface Fixture {
  id: string;
  kickoffAt: string;
  status: string;
  homeTeam: { shortName: string };
  awayTeam: { shortName: string };
  homeScore: number | null;
  awayScore: number | null;
  round: string | null;
}

export default async function MatchesPage() {
  await requirePermission('match.read');

  // Fixtures and results together: on match day the operator wants the one happening now,
  // which may already have moved out of "upcoming".
  const [fixtures, results] = await Promise.all([
    apiFetch<Fixture[]>('/football/fixtures?locale=en&limit=20'),
    apiFetch<Fixture[]>('/football/results?locale=en&limit=10'),
  ]);

  const rows = [...(fixtures.ok ? fixtures.data : []), ...(results.ok ? results.data : [])];

  return (
    <>
      <h1 className={styles.heading}>Matches</h1>
      {rows.length === 0 ? (
        <p className={styles.muted}>No matches.</p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>Match</th>
                <th>Kick-off</th>
                <th>Status</th>
                <th>Score</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((match) => (
                <tr key={match.id}>
                  <td>
                    {match.homeTeam.shortName} — {match.awayTeam.shortName}
                    <div className={content.slug}>{match.round ?? ''}</div>
                  </td>
                  <td className={content.date}>
                    {new Date(match.kickoffAt).toLocaleString('en-GB', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td>
                    <span className={`${content.status} ${content[match.status] ?? ''}`}>
                      {match.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    {match.homeScore === null
                      ? '—'
                      : `${match.homeScore} – ${match.awayScore}`}
                  </td>
                  <td>
                    <Link href={`/matches/${match.id}`} className={content.primaryLink}>
                      Operate
                    </Link>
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
