import { requirePermission } from '@/lib/dal';
import { StaffEditor } from '../staff-editor';
import styles from '../../dashboard.module.css';

export default async function NewStaffPage() {
  await requirePermission('player.manage');
  return (
    <>
      <h1 className={styles.heading}>Add staff member</h1>
      <p className={styles.muted}>
        Names and role titles are translated per language — the role dropdown only decides how
        the club page groups them.
      </p>
      <StaffEditor />
    </>
  );
}
