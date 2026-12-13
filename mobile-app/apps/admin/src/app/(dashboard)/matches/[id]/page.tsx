import { notFound } from 'next/navigation';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { OperatorConsole, type OperatorMatch } from './operator-console';
import styles from '../../dashboard.module.css';

export default async function OperateMatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('match.operate');
  const { id } = await params;

  const result = await apiFetch<OperatorMatch>(`/admin/football/matches/${id}/operator`);
  if (!result.ok) notFound();

  return (
    <>
      <h1 className={styles.heading}>Match operator</h1>
      <p className={styles.muted}>
        The score comes from the live data feed while the feed has the match, and is otherwise
        derived from the events below. It cannot be typed, so the timeline and the scoreline
        can never disagree.
      </p>
      <OperatorConsole match={result.data} />
    </>
  );
}
