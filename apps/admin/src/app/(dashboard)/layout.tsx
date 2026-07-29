import Link from 'next/link';

import { getSessionState } from '@/lib/dal';
import { redirect } from 'next/navigation';
import { ApiUnavailable } from './api-unavailable';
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
  const session = await getSessionState();

  // Handled here rather than thrown, and this is not a stylistic choice. The failure
  // happens while the server renders a *layout*, and no error boundary can catch that:
  // `(dashboard)/error.tsx` covers its page and children but not its own layout,
  // `app/error.tsx` is a sibling because a route group shares the segment level, and
  // `global-error.tsx` is a client component that never gets to run because the server
  // render is what failed. All three were tried against a real outage and all three left
  // the operator with a blank 500.
  //
  // Rendering the panel instead of `children` also stops every page below from making the
  // same doomed request and failing in its own way.
  if (session.status === 'misconfigured') return <ApiUnavailable reason="misconfigured" />;
  if (session.status === 'unavailable') return <ApiUnavailable />;
  // Via /logout, so the cookie goes with them — see dal.ts.
  if (session.status === 'anonymous') redirect('/logout');

  const user = session.user;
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
