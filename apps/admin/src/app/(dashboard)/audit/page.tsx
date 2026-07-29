import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import audit from './audit.module.css';

interface AuditEntry {
  id: string;
  createdAt: string;
  action: string;
  entityType: string;
  entityId: string | null;
  reason: string | null;
  actor: string | null;
}

interface Page {
  items: AuditEntry[];
  nextCursor: string | null;
}

/**
 * The audit log.
 *
 * Read-only, and there is no route here that could be anything else — the table rejects
 * UPDATE and DELETE at the database level. A log that can be corrected is not a log.
 */
export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; cursor?: string }>;
}) {
  await requirePermission('audit.read');
  const { action, cursor } = await searchParams;

  const query = new URLSearchParams();
  if (action) query.set('action', action);
  if (cursor) query.set('cursor', cursor);

  const [page, actions] = await Promise.all([
    apiFetch<Page>(`/admin/audit${query.size ? `?${query}` : ''}`),
    apiFetch<string[]>('/admin/audit/actions'),
  ]);

  if (!page.ok) {
    return (
      <>
        <h1 className={styles.heading}>Audit log</h1>
        <div className={content.errorBox} role="alert">
          <p>Could not load the audit log: {page.error.message}</p>
          <Link href="/audit">Try again</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={content.header}>
        <h1 className={styles.heading}>Audit log</h1>
      </div>

      <p className={styles.muted}>
        Every administrative action, oldest preserved. Entries cannot be edited or removed —
        the database refuses both.
      </p>

      {actions.ok && actions.data.length > 0 && (
        // Built from what is actually in the log rather than a hardcoded list, which would
        // drift the first time a new action is recorded.
        <nav className={audit.filters} aria-label="Filter by action">
          <Link
            href="/audit"
            className={`${audit.filter} ${!action ? audit.filterActive : ''}`}
          >
            All
          </Link>
          {actions.data.map((name) => (
            <Link
              key={name}
              href={`/audit?action=${encodeURIComponent(name)}`}
              className={`${audit.filter} ${action === name ? audit.filterActive : ''}`}
            >
              {name}
            </Link>
          ))}
        </nav>
      )}

      {page.data.items.length === 0 ? (
        <p className={styles.muted}>
          {action ? `Nothing recorded for ${action}.` : 'Nothing recorded yet.'}
        </p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Subject</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {page.data.items.map((entry) => (
                <tr key={entry.id}>
                  <td className={content.date}>
                    {new Date(entry.createdAt).toLocaleString('en-GB', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </td>
                  <td>
                    {/* No actor means the schedule fired rather than a person acting.
                        Saying so beats a blank cell, which reads as missing data. */}
                    {entry.actor ?? <span className={audit.system}>system</span>}
                  </td>
                  <td>
                    <code className={audit.action}>{entry.action}</code>
                  </td>
                  <td>
                    {entry.entityType}
                    {entry.entityId && (
                      <div className={content.slug}>{entry.entityId}</div>
                    )}
                  </td>
                  <td>{entry.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {page.data.nextCursor && (
        <p className={audit.more}>
          <Link
            href={`/audit?${action ? `action=${encodeURIComponent(action)}&` : ''}cursor=${page.data.nextCursor}`}
          >
            Older entries →
          </Link>
        </p>
      )}
    </>
  );
}
