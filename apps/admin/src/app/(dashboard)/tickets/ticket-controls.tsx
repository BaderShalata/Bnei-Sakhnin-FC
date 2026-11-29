'use client';

import { useActionState, useState, useTransition } from 'react';

import {
  closeTicketSales,
  createTicketType,
  updateTicketType,
  type ActionResult,
} from './actions';
import styles from '../dashboard.module.css';

interface Fixture {
  id: string;
  kickoffAt: string;
  homeTeam: { shortName: string };
  awayTeam: { shortName: string };
}

const fixtureLabel = (f: Fixture) =>
  `${f.homeTeam.shortName} v ${f.awayTeam.shortName} — ${new Date(f.kickoffAt).toLocaleString('en-GB')}`;

/** Sixteen minutes before kick-off, in the format a datetime-local input wants. */
function defaultCloseTime(kickoffAt: string): string {
  const close = new Date(new Date(kickoffAt).getTime() - 15 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${close.getFullYear()}-${pad(close.getMonth() + 1)}-${pad(close.getDate())}T${pad(close.getHours())}:${pad(close.getMinutes())}`;
}

/**
 * Put a ticket on sale.
 *
 * Arabic is the only required name, as everywhere else: the club is Arabic-first and the
 * API's fallback chain serves it to everyone until the other translations arrive. Demanding
 * three is how a ticket misses the window it exists for.
 */
export function CreateTicketTypeForm({ fixtures }: { fixtures: Fixture[] }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(
    createTicketType,
    {},
  );
  const [matchId, setMatchId] = useState(fixtures[0]?.id ?? '');

  if (fixtures.length === 0) {
    return <p className={styles.muted}>No upcoming fixtures to sell tickets for.</p>;
  }

  const selected = fixtures.find((f) => f.id === matchId) ?? fixtures[0];

  return (
    <form action={action} className={styles.card} style={{ display: 'grid', gap: '0.75rem' }}>
      <label>
        Match
        <select
          name="matchId"
          required
          value={matchId}
          onChange={(e) => setMatchId(e.target.value)}
        >
          {fixtures.map((f) => (
            <option key={f.id} value={f.id}>
              {fixtureLabel(f)}
            </option>
          ))}
        </select>
      </label>

      <label>
        Key
        <input name="key" required defaultValue="standing" pattern="[a-z][a-z0-9_]{1,39}" />
        <span className={styles.muted}>
          Lowercase, no spaces. This is what reporting and reconciliation use, so it should not
          change once tickets have been sold.
        </span>
      </label>

      <label>
        Name (Arabic, required)
        <input name="nameAr" required dir="rtl" defaultValue="مدرج الوقوف" />
      </label>

      <label>
        Name (Hebrew)
        <input name="nameHe" dir="rtl" />
      </label>

      <label>
        Name (English)
        <input name="nameEn" defaultValue="Standing" />
      </label>

      <label>
        Price (₪)
        {/* Typed in shekels because that is what a ticket manager knows the price in.
            Converted to agorot in the action, where it is testable. */}
        <input name="price" required inputMode="decimal" defaultValue="45" />
      </label>

      <label>
        Capacity
        <input
          name="capacity"
          type="number"
          min={1}
          max={100000}
          required
          defaultValue={500}
        />
      </label>

      <label>
        Most one supporter may buy
        <input name="maxPerUser" type="number" min={1} max={20} defaultValue={6} />
      </label>

      <label>
        Sales close
        {/* Defaulted to a quarter of an hour before kick-off rather than to kick-off itself:
            selling to somebody who cannot reach the ground in time is a refund and a
            complaint, not a sale. */}
        <input
          name="salesCloseAt"
          type="datetime-local"
          required
          key={selected?.id}
          defaultValue={selected ? defaultCloseTime(selected.kickoffAt) : undefined}
        />
      </label>

      {state.error ? (
        <p role="alert" className={styles.muted}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p className={styles.muted}>On sale.</p> : null}

      <button type="submit" disabled={pending}>
        {pending ? 'Putting on sale…' : 'Put on sale'}
      </button>
    </form>
  );
}

/**
 * Stop selling, now.
 *
 * Confirmed, because it is irreversible from this screen — reopening means editing the
 * closing time back to the future, which is deliberately more deliberate than one click.
 */
export function CloseSalesButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Stop selling "${name}" immediately?`)) return;
          start(async () => {
            const result = await closeTicketSales(id);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : 'Stop selling'}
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
 * Add capacity to something already on sale.
 *
 * Only upwards from this control. Reducing capacity below what is held or sold is refused by
 * the API and by a database CHECK, and a stepper that can walk into that refusal is a worse
 * experience than one that cannot express it.
 */
export function AddCapacityControl({ id, capacity }: { id: string; capacity: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState(50);

  return (
    <>
      <input
        type="number"
        min={1}
        max={10000}
        value={amount}
        aria-label="Extra capacity"
        style={{ width: '5rem' }}
        onChange={(e) => setAmount(Number(e.target.value))}
      />
      <button
        type="button"
        disabled={pending || amount < 1}
        onClick={() =>
          start(async () => {
            const result = await updateTicketType(id, { capacity: capacity + amount });
            setError(result.error ?? null);
          })
        }
      >
        {pending ? '…' : 'Add'}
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
