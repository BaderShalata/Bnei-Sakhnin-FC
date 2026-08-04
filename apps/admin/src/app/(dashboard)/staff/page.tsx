import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';

export default async function StaffPage() {
  await requirePermission('player.manage');
  // The row type comes from the contract, not a hand-declared guess — see the squad page.
  const result = await apiFetch<ApiOk<'/admin/squad/staff'>>('/admin/squad/staff');

  if (!result.ok) {
    // A failed load says what happened and offers a way forward, rather than rendering an
    // empty table that reads as "there is no staff".
    return (
      <>
        <h1 className={styles.heading}>Staff</h1>
        <div className={content.errorBox} role="alert">
          <p>Could not load the staff: {result.error.message}</p>
          <Link href="/staff">Try again</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={content.header}>
        <h1 className={styles.heading}>Staff</h1>
        <Link href="/staff/new" className={content.primaryLink}>
          Add staff member
        </Link>
      </div>

      {result.data.length === 0 ? (
        <p className={styles.muted}>No staff yet.</p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Languages</th>
                <th>Order</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((member) => (
                <tr key={member.id}>
                  <td>
                    <Link href={`/staff/${member.id}`} className={content.titleLink}>
                      {member.name}
                    </Link>
                    <div className={content.slug}>{member.slug}</div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>
                    {member.role.replace(/_/g, ' ')}
                  </td>
                  <td>
                    {/* Which languages exist, visible without opening each record — so a
                        missing translation is noticed rather than discovered by a
                        supporter reading a name in the wrong alphabet. */}
                    <span className={content.locales}>
                      {['ar', 'he', 'en'].map((locale) => (
                        <span
                          key={locale}
                          className={
                            member.locales.includes(locale)
                              ? content.localePresent
                              : content.localeMissing
                          }
                          title={
                            member.locales.includes(locale)
                              ? `${locale.toUpperCase()} translated`
                              : `${locale.toUpperCase()} missing`
                          }
                        >
                          {locale}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className={content.date}>{member.sortOrder}</td>
                  <td>
                    <span
                      className={`${content.status} ${member.isActive ? content.published : content.archived}`}
                    >
                      {member.isActive ? 'Active' : 'Inactive'}
                    </span>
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
