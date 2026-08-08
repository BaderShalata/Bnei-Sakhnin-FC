import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';

/**
 * Read-only account lookup, for whoever answers support email.
 *
 * Nothing here mutates — the write operations that exist (suspend from the community,
 * revoke a scanner) live on their own screens with their own permissions and reasons.
 * Every search is audited on the API side with the query and who ran it: looking up who
 * holds an account is a privileged read of personal data.
 */
export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  await requirePermission('user.read');
  const { email } = await searchParams;
  const query = (email ?? '').trim();

  const result =
    query.length >= 3
      ? await apiFetch<ApiOk<'/admin/users'>>(
          `/admin/users?email=${encodeURIComponent(query)}`,
        )
      : null;

  return (
    <>
      <h1 className={styles.heading}>Accounts</h1>
      <p className={styles.muted}>
        Read-only. Find an account by email address and see what state it is in — every search
        is recorded in the audit log with who ran it.
      </p>

      <form method="get" className={content.header}>
        <input
          type="search"
          name="email"
          defaultValue={query}
          placeholder="Part of an email address…"
          minLength={3}
          required
          className={content.searchInput ?? undefined}
          aria-label="Email address"
        />
        <button type="submit" className={content.primaryLink}>
          Search
        </button>
      </form>

      {result === null ? (
        <p className={styles.muted}>
          {query
            ? 'Type at least three characters of the address.'
            : 'Search to look up an account.'}
        </p>
      ) : !result.ok ? (
        <p className={styles.muted}>Could not search: {result.error.message}</p>
      ) : result.data.length === 0 ? (
        <p className={styles.muted}>No account matches “{query}”.</p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>Account</th>
                <th>Status</th>
                <th>Signed up</th>
                <th>Last sign-in</th>
                <th>Sessions</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((account) => (
                <tr key={account.id}>
                  <td>
                    {account.displayName ?? <span className={styles.muted}>(no name)</span>}
                    <br />
                    <span className={styles.muted}>{account.email ?? '(no address)'}</span>
                  </td>
                  <td>
                    {account.status}
                    {!account.emailVerified && (
                      <>
                        <br />
                        <span className={styles.muted}>unverified</span>
                      </>
                    )}
                    {account.communitySuspended && (
                      <>
                        <br />
                        <span className={styles.muted}>community-suspended</span>
                      </>
                    )}
                    {account.lockedOut && (
                      <>
                        <br />
                        <span className={styles.muted}>locked out</span>
                      </>
                    )}
                  </td>
                  <td>{new Date(account.createdAt).toLocaleDateString('en-GB')}</td>
                  <td>
                    {account.lastLoginAt
                      ? new Date(account.lastLoginAt).toLocaleString('en-GB')
                      : '—'}
                  </td>
                  <td>{account.activeSessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
