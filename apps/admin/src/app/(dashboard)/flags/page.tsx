import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import { FlagSwitch, KillSwitchButton } from './flag-controls';

interface Flag {
  key: string;
  description: string | null;
  isEnabled: boolean;
  killSwitch: boolean;
  effective: boolean;
  updatedAt: string;
  precondition: string | null;
  wired: boolean;
}

/**
 * Feature flags.
 *
 * Until this screen existed, switching the community on meant running SQL against production —
 * the kind of thing that ends up being done at eleven at night by whoever still has database
 * access, with no record of who or why. Every change here needs a reason and is audited.
 *
 * Three columns rather than one switch, because they say different things: `isEnabled` is the
 * intention, the kill switch overrides it, and **what it actually does right now** is the
 * answer somebody in an incident is looking for. A single toggle would hide the case where the
 * flag is "on" and doing nothing.
 */
export default async function FlagsPage() {
  await requirePermission('feature_flag.manage');

  const flags = await apiFetch<Flag[]>('/admin/flags');

  return (
    <>
      <h1 className={styles.heading}>Feature flags</h1>
      <p className={styles.muted}>
        Changes take effect within five seconds. The read cache is deliberately short — a flag
        that takes a minute to apply is not one anybody trusts during an incident.
      </p>

      {!flags.ok ? (
        <p className={styles.muted}>Could not load flags: {flags.error.message}</p>
      ) : flags.data.length === 0 ? (
        <p className={styles.muted}>No flags.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Flag</th>
              <th>Right now</th>
              <th>Set to</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {flags.data.map((flag) => (
              <tr key={flag.key}>
                <td>
                  <code>{flag.key}</code>
                  {flag.description ? (
                    <>
                      <br />
                      <span className={styles.muted}>{flag.description}</span>
                    </>
                  ) : null}
                  {flag.precondition ? (
                    <>
                      <br />
                      {/* The precondition sits next to the switch rather than in a wiki,
                          because a precondition somebody has to go and find is one they
                          will not. */}
                      <span className={styles.muted}>
                        <strong>Before turning on:</strong> {flag.precondition}
                      </span>
                    </>
                  ) : null}
                  {!flag.wired ? (
                    <>
                      <br />
                      <span className={styles.muted}>
                        Nothing in the codebase reads this — changing it does nothing.
                      </span>
                    </>
                  ) : null}
                </td>
                <td>
                  {/* The answer somebody in an incident wants, not the intention. */}
                  <strong>{flag.effective ? 'ON' : 'OFF'}</strong>
                  {flag.killSwitch ? (
                    <>
                      <br />
                      <span className={styles.muted}>emergency stop pulled</span>
                    </>
                  ) : null}
                </td>
                <td>{flag.isEnabled ? 'on' : 'off'}</td>
                <td className={content.actions}>
                  <FlagSwitch
                    flagKey={flag.key}
                    isEnabled={flag.isEnabled}
                    precondition={flag.precondition}
                  />
                  {flag.wired ? (
                    <KillSwitchButton flagKey={flag.key} killSwitch={flag.killSwitch} />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
