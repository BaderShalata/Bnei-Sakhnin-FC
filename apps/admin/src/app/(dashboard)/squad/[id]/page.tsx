import { notFound } from 'next/navigation';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { PlayerEditor } from '../player-editor';
import styles from '../../dashboard.module.css';

export default async function EditPlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('player.manage');
  const { id } = await params;

  const result = await apiFetch<Parameters<typeof PlayerEditor>[0]['player']>(
    `/admin/squad/players/${id}`,
  );
  if (!result.ok) notFound();

  return (
    <>
      <h1 className={styles.heading}>Edit player</h1>
      <p className={styles.muted}>version {result.data?.version}</p>
      <PlayerEditor player={result.data} />
    </>
  );
}
