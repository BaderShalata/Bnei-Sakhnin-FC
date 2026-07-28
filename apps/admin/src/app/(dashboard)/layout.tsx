import Link from 'next/link';

import { requireUser } from '@/lib/dal';
import { visibleNavItems } from '@/lib/navigation';
import { logout } from '@/app/actions/auth';
import styles from './dashboard.module.css';

/**
 * The dashboard shell.
 *
 * The auth check here is for the chrome only — the navigation cannot be rendered without
 * knowing the operator's permissions. Each page performs its own check, because layouts
 * do not re-render on client navigation and so cannot be relied upon to gate anything.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const items = visibleNavItems(user.permissions);

  return (
    <div className={styles.shell}>
      <a href="#main" className="visually-hidden">
        Skip to content
      </a>

      <nav className={styles.sidebar} aria-label="Sections">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true" />
          Sakhnin FC
        </div>

        <ul className={styles.navList}>
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={styles.navLink}>
                {item.labelKey}
              </Link>
            </li>
          ))}
        </ul>

        <form action={logout} className={styles.signOut}>
          <button type="submit" className={styles.signOutButton}>
            Sign out
          </button>
        </form>
      </nav>

      <main id="main" className={styles.main}>
        {children}
      </main>
    </div>
  );
}
