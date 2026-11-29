'use client';

import { useState, useTransition } from 'react';

import { decideAppeal, type ActionResult } from '../actions';

/**
 * Uphold or overturn, with the note required up front. The note is not an annotation —
 * it is the reply the supporter reads, so the controls refuse to enable until it says
 * something.
 */
export function AppealControls({ appealId }: { appealId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const result = await fn();
      setError(result.error ?? null);
      if (!result.error) setNote('');
    });

  const needsNote = note.trim().length < 3;

  return (
    <div style={{ display: 'grid', gap: '0.5rem' }}>
      <input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Reply to the supporter…"
        maxLength={1000}
        aria-label="Decision note"
      />
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          disabled={pending || needsNote}
          onClick={() => run(() => decideAppeal(appealId, 'upheld', note))}
        >
          Uphold
        </button>
        <button
          type="button"
          disabled={pending || needsNote}
          onClick={() => run(() => decideAppeal(appealId, 'overturned', note))}
        >
          Overturn
        </button>
      </div>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}
