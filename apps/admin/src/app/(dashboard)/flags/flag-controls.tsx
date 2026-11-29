'use client';

import { useState, useTransition } from 'react';

import { setFlag, setKillSwitch } from './actions';
import styles from '../dashboard.module.css';

/**
 * The switch.
 *
 * Turning something **on** asks for confirmation and shows the precondition; turning it off
 * does not. That asymmetry is deliberate: switching a feature off during an incident should be
 * one press, and switching one on for thirty thousand supporters should make somebody read a
 * sentence first.
 */
export function FlagSwitch({
  flagKey,
  isEnabled,
  precondition,
}: {
  flagKey: string;
  isEnabled: boolean;
  precondition: string | null;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const turningOn = !isEnabled;
          if (turningOn && precondition) {
            if (!confirm(`Before turning this on:\n\n${precondition}\n\nContinue?`)) return;
          }
          const reason = prompt(
            turningOn ? `Why is "${flagKey}" being turned on?` : `Why is it being turned off?`,
          );
          if (reason === null) return;
          if (reason.trim().length < 3) {
            setError('Say why. It is the record of the decision.');
            return;
          }
          start(async () => {
            const result = await setFlag(flagKey, turningOn, reason);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : isEnabled ? 'Turn off' : 'Turn on'}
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

/**
 * The emergency stop.
 *
 * Separate from the switch above because it means something different: `isEnabled` is "should
 * this be on", and the kill switch is "stop it now regardless". Somebody reaching for this
 * during an incident should not have to work out which of the two columns to change.
 */
export function KillSwitchButton({
  flagKey,
  killSwitch,
}: {
  flagKey: string;
  killSwitch: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const reason = prompt(
            killSwitch
              ? `Why is the emergency stop on "${flagKey}" being released?`
              : `Why is the emergency stop being pulled on "${flagKey}"?`,
          );
          if (reason === null) return;
          if (reason.trim().length < 3) {
            setError('Say why.');
            return;
          }
          start(async () => {
            const result = await setKillSwitch(flagKey, !killSwitch, reason);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : killSwitch ? 'Release stop' : 'Emergency stop'}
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
