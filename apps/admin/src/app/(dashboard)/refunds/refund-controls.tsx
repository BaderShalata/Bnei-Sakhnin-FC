'use client';

import { useState, useTransition } from 'react';

import { refundOrder } from './actions';
import styles from '../dashboard.module.css';

/**
 * Refund a single order.
 *
 * Confirmed, and the confirmation names what will happen rather than asking "are you sure":
 * refunding voids the tickets so the gate refuses them, and somebody clicking this on a match
 * day should know that before they do rather than after.
 */
export function RefundButton({
  orderId,
  total,
  ticketsUsed,
}: {
  orderId: string;
  total: string;
  ticketsUsed: number;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const reason = prompt(`Why is ${total} being refunded?`);
          if (reason === null) return;
          if (reason.trim().length < 3) {
            setError('Say why. It is the line an accountant reads later.');
            return;
          }
          const warning =
            ticketsUsed > 0
              ? `${ticketsUsed} of these tickets have already been used at a gate. Refund anyway?`
              : 'This voids the tickets — the gate will refuse them. Continue?';
          if (!confirm(warning)) return;

          start(async () => {
            const result = await refundOrder(orderId, reason);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : 'Refund'}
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
