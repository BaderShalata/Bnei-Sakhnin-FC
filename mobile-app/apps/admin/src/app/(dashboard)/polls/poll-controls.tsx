'use client';

import { useActionState, useState, useTransition } from 'react';

import { createMotmPoll, setPollStatus, type ActionResult } from './actions';
import styles from '../dashboard.module.css';

interface Fixture {
  id: string;
  kickoffAt: string;
  homeTeam: { shortName: string };
  awayTeam: { shortName: string };
}

/**
 * The create form.
 *
 * Arabic is the only required question. The club is Arabic-first, and demanding three
 * translations before a poll can open is how a poll misses the window it exists for — the
 * API's fallback chain serves Arabic to everyone until the others arrive.
 */
export function CreateMotmForm({ fixtures }: { fixtures: Fixture[] }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(createMotmPoll, {});

  if (fixtures.length === 0) {
    return <p className={styles.muted}>No finished matches to attach a poll to yet.</p>;
  }

  return (
    <form action={action} className={styles.card} style={{ display: 'grid', gap: '0.75rem' }}>
      <label>
        Match
        <select name="matchId" required>
          {fixtures.map((f) => (
            <option key={f.id} value={f.id}>
              {f.homeTeam.shortName} v {f.awayTeam.shortName} —{' '}
              {new Date(f.kickoffAt).toLocaleDateString('en-GB')}
            </option>
          ))}
        </select>
      </label>

      <label>
        Question (Arabic, required)
        <input name="questionAr" defaultValue="من هو رجل المباراة؟" required dir="rtl" />
      </label>

      <label>
        Question (Hebrew)
        <input name="questionHe" dir="rtl" />
      </label>

      <label>
        Question (English)
        <input name="questionEn" />
      </label>

      <label>
        Hours open
        <input name="hoursOpen" type="number" min={1} max={720} defaultValue={48} />
      </label>

      {state.error ? (
        <p role="alert" className={styles.muted}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p className={styles.muted}>Poll opened.</p> : null}

      <button type="submit" disabled={pending}>
        {pending ? 'Opening…' : 'Open Man of the Match poll'}
      </button>
    </form>
  );
}

/** Open or close an existing poll. */
export function PollStatusButtons({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const next = status === 'open' ? 'closed' : 'open';

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await setPollStatus(id, next);
            // Says why rather than doing nothing visible. A button that appears to ignore a
            // click reads as broken software.
            setError(result.error ?? null);
          })
        }
      >
        {pending ? '…' : next === 'open' ? 'Open' : 'Close'}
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
