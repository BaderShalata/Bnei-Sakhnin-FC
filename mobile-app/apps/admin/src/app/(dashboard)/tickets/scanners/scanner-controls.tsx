'use client';

import { useActionState, useState, useTransition } from 'react';

import { enrolScanner, revokeScanner, type ActionResult } from '../actions';
import styles from '../../dashboard.module.css';

/**
 * Enrol a scanner.
 *
 * The token is rendered exactly once, here, from the action result. It is never fetched
 * again and the API keeps only a hash — so this component says so plainly rather than
 * letting somebody close the panel assuming they can come back for it.
 */
export function EnrolScannerForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(enrolScanner, {});

  return (
    <form action={action} className={styles.card} style={{ display: 'grid', gap: '0.75rem' }}>
      <label>
        Name this device
        <input name="label" required placeholder="North gate — handset 2" />
        <span className={styles.muted}>
          Whatever a supervisor would say out loud when asking for it back.
        </span>
      </label>

      {state.error ? (
        <p role="alert" className={styles.muted}>
          {state.error}
        </p>
      ) : null}

      {state.token ? (
        <div role="status">
          <p>
            <strong>Paste this into the scanner now.</strong> It cannot be shown again — the
            server keeps only a hash of it. If it is lost, enrol a new device.
          </p>
          <code
            style={{
              display: 'block',
              padding: '0.75rem',
              wordBreak: 'break-all',
              userSelect: 'all',
            }}
          >
            {state.token}
          </code>
        </div>
      ) : null}

      <button type="submit" disabled={pending}>
        {pending ? 'Enrolling…' : 'Enrol scanner'}
      </button>
    </form>
  );
}

/**
 * Revoke a scanner.
 *
 * The reason is required rather than optional, and the database agrees. A revocation with
 * no reason is an entry nobody can act on six weeks later, when the only question that
 * matters is whether the device was lost or simply retired.
 */
export function RevokeScannerButton({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const reason = prompt(`Why is "${label}" being revoked?`);
          if (reason === null) return;
          if (reason.trim().length < 3) {
            setError('Say why — this is the only record of what happened.');
            return;
          }
          start(async () => {
            const result = await revokeScanner(id, reason);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : 'Revoke'}
      </button>
      {error ? (
        <span role="alert" className={styles.muted}>
          {' '}
          {error}
        </span>
      ) : null}
    </>
  );
}
