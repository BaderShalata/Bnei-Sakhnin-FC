import { requireUser } from '@/lib/dal';
import styles from './dashboard.module.css';

/**
 * Overview.
 *
 * Deliberately shows what the signed-in operator can actually do, rather than inventing
 * placeholder metrics. Fabricated numbers on a dashboard are worse than an empty one —
 * somebody eventually believes them.
 */
export default async function OverviewPage() {
  // Its own check. A layout cannot gate a page, because layouts do not re-render on
  // client navigation.
  const user = await requireUser();

  return (
    <>
      <h1 className={styles.heading}>Overview</h1>
      <p className={styles.muted}>
        Signed in with {user.permissions.length} permission
        {user.permissions.length === 1 ? '' : 's'}.
      </p>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Permissions held</h2>
          <p className={styles.cardValue}>{user.permissions.length}</p>
        </section>
      </div>

      <h2 className={styles.cardTitle} style={{ marginBlockStart: 'var(--space-6)' }}>
        Your permissions
      </h2>
      <div className={styles.permissions}>
        {user.permissions.length === 0 ? (
          <p className={styles.muted}>
            This account holds no administrative permissions. Ask a super administrator to
            grant a role.
          </p>
        ) : (
          user.permissions.map((permission) => (
            <span key={permission} className={styles.chip}>
              {permission}
            </span>
          ))
        )}
      </div>
    </>
  );
}
