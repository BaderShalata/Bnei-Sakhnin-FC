import { requirePermission } from '@/lib/dal';
import { PlayerEditor } from '../player-editor';
import styles from '../../dashboard.module.css';

export default async function NewPlayerPage() {
  await requirePermission('player.manage');
  return (
    <>
      <h1 className={styles.heading}>Add player</h1>
      <p className={styles.muted}>Squad numbers must be free among active players.</p>
      <PlayerEditor />
    </>
  );
}
