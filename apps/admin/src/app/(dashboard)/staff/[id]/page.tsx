import { notFound } from 'next/navigation';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { StaffEditor } from '../staff-editor';
import styles from '../../dashboard.module.css';

export default async function EditStaffPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('player.manage');
  const { id } = await params;

  const result = await apiFetch<Parameters<typeof StaffEditor>[0]['staff']>(
    `/admin/squad/staff/${id}`,
  );
  if (!result.ok) notFound();

  return (
    <>
      <h1 className={styles.heading}>Edit staff member</h1>
      <StaffEditor staff={result.data} />
    </>
  );
}
