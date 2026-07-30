import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../../dashboard.module.css';
import content from '../../content/content.module.css';
import { EnrolScannerForm, RevokeScannerButton } from './scanner-controls';

interface DeviceSummary {
  id: string;
  label: string;
  revokedAt: string | null;
  revokedReason: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  scanCount: number;
}

/**
 * Scanners.
 *
 * A device is a second factor on top of the operator's session, and it exists for one
 * scenario: a handset with a signed-in scanner account walks out of the ground. Turnstile
 * staff share a small number of accounts — issuing one per steward per match is not something
 * a club can operate — so the account is a useless revocation unit. Disabling it to deal with
 * one lost phone closes every gate at once, mid-match. The device is the right unit.
 */
export default async function ScannersPage() {
  await requirePermission('ticket.manage');

  const devices = await apiFetch<DeviceSummary[]>('/admin/scanner-devices');

  return (
    <>
      <h1 className={styles.heading}>Scanners</h1>
      <p className={styles.muted}>
        Revoking a device stops it validating immediately and affects no other gate. It cannot
        be undone — enrol a new device instead. <Link href="/tickets">← Tickets</Link>
      </p>

      {!devices.ok ? (
        <p className={styles.muted}>Could not load scanners: {devices.error.message}</p>
      ) : devices.data.length === 0 ? (
        <p className={styles.muted}>No scanners enrolled yet.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Device</th>
              <th>Scans</th>
              <th>Last seen</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {devices.data.map((d) => (
              <tr key={d.id} className={d.revokedAt ? content.archived : undefined}>
                <td>{d.label}</td>
                <td>{d.scanCount}</td>
                <td>
                  {/* "Never" rather than a blank: a device that has never checked in is
                      one somebody enrolled and did not set up, which is worth noticing
                      before a match rather than during one. */}
                  {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString('en-GB') : 'Never'}
                </td>
                <td>
                  {d.revokedAt ? (
                    <>
                      Revoked {new Date(d.revokedAt).toLocaleDateString('en-GB')}
                      <br />
                      <span className={styles.muted}>{d.revokedReason}</span>
                    </>
                  ) : (
                    'Active'
                  )}
                </td>
                <td className={content.actions}>
                  {d.revokedAt ? null : <RevokeScannerButton id={d.id} label={d.label} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className={styles.cardTitle} style={{ marginTop: '2rem' }}>
        Enrol a scanner
      </h2>
      <EnrolScannerForm />
    </>
  );
}
