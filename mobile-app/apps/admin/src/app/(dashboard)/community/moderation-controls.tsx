'use client';

import { useActionState, useState, useTransition } from 'react';

import {
  addBlockedWord,
  dismissReport,
  liftSuspension,
  moderate,
  removeBlockedWord,
  suspendSupporter,
  type ActionResult,
} from './actions';
import styles from '../dashboard.module.css';

/**
 * The four decisions on one report, with the reason typed once.
 *
 * A single reason field shared across the buttons rather than four prompts: a moderator
 * working a queue types the reason, then decides what to do about it, and asking again per
 * button is how "spam" ends up being the reason for everything.
 */
export function ReportActions({
  reportId,
  kind,
  contentId,
  authorId,
  status,
}: {
  reportId: string;
  kind: 'post' | 'comment';
  contentId: string;
  authorId: string;
  status: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const target = kind === 'post' ? { postId: contentId } : { commentId: contentId };

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const result = await fn();
      setError(result.error ?? null);
      if (!result.error) setReason('');
    });

  const needsReason = reason.trim().length < 3;

  return (
    <div style={{ display: 'grid', gap: '0.5rem' }}>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why? (required)"
        aria-label="Reason for this decision"
      />
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {status === 'visible' ? (
          <>
            <button
              type="button"
              disabled={pending || needsReason}
              onClick={() => run(() => moderate(target, 'hide', reason))}
            >
              Hide
            </button>
            <button
              type="button"
              disabled={pending || needsReason}
              onClick={() => {
                // Removal is the only irreversible one on this screen, so it is the only one
                // that asks twice.
                if (!confirm('Remove this permanently? Hiding is reversible; this is not.')) {
                  return;
                }
                run(() => moderate(target, 'remove', reason));
              }}
            >
              Remove
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={pending || needsReason}
            onClick={() => run(() => moderate(target, 'restore', reason))}
          >
            Restore
          </button>
        )}
        <button
          type="button"
          disabled={pending || needsReason}
          onClick={() => run(() => dismissReport(reportId, reason))}
        >
          Nothing wrong
        </button>
        <button
          type="button"
          disabled={pending || needsReason}
          onClick={() => {
            const days = prompt('Suspend for how many days? Leave blank for indefinite.');
            if (days === null) return;
            const parsed = days.trim() === '' ? null : Number(days);
            if (parsed !== null && (!Number.isInteger(parsed) || parsed < 1)) {
              setError('Enter a whole number of days, or leave it blank.');
              return;
            }
            run(() => suspendSupporter(authorId, reason, parsed));
          }}
        >
          Suspend author
        </button>
      </div>
      {needsReason ? (
        <span className={styles.muted}>Type a reason to enable these.</span>
      ) : null}
      {error ? (
        <span role="alert" className={styles.muted}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function LiftSuspensionButton({ userId, name }: { userId: string; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const reason = prompt(`Why is ${name}'s suspension being lifted?`);
          if (reason === null) return;
          start(async () => {
            const result = await liftSuspension(userId, reason);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : 'Lift'}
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
 * The blocked-word list.
 *
 * Two severities on the same form, because the difference is the whole point: `block` refuses
 * the post, `flag` publishes it and puts it in the queue. One list forced to do both jobs means
 * either over-blocking or under-moderating.
 */
export function BlockedWordForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(addBlockedWord, {});

  return (
    <form action={action} className={styles.card} style={{ display: 'grid', gap: '0.75rem' }}>
      <label>
        Word or phrase
        <input name="word" required minLength={2} />
        <span className={styles.muted}>
          Matched against normalised text, so diacritics, spacing and repeated letters do not
          get past it.
        </span>
      </label>
      <label>
        What should happen
        <select name="severity" defaultValue="flag">
          <option value="flag">Publish it and queue it for review</option>
          <option value="block">Refuse the post outright</option>
        </select>
      </label>
      {state.error ? (
        <p role="alert" className={styles.muted}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p className={styles.muted}>Added.</p> : null}
      <button type="submit" disabled={pending}>
        {pending ? 'Adding…' : 'Add'}
      </button>
    </form>
  );
}

export function RemoveWordButton({ word }: { word: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await removeBlockedWord(word);
            setError(result.error ?? null);
          })
        }
      >
        {pending ? '…' : 'Remove'}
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
