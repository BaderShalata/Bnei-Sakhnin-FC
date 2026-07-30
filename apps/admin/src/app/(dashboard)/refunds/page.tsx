import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { formatMinor } from '@/lib/money';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import { RefundButton } from './refund-controls';

interface Refundable {
  id: string;
  placedAt: string;
  totalMinor: number;
  currency: string;
  buyer: string;
  ticketsUsed: number;
  lines: { quantity: number; what: string }[];
}

/**
 * Refunds.
 *
 * One screen for all three kinds of order — tickets, merchandise, membership — because a
 * refund is the same decision every time: give the money back and undo what it bought.
 *
 * The "used" count is the column that changes a decision. A refund before anybody has been
 * through a turnstile is bookkeeping; one after is a conversation, and the person clicking
 * should be able to tell which they are in without opening anything.
 */
export default async function RefundsPage() {
  await requirePermission('order.read');

  const orders = await apiFetch<Refundable[]>('/admin/refunds');

  return (
    <>
      <h1 className={styles.heading}>Refunds</h1>
      <p className={styles.muted}>
        Refunding voids the tickets so the gate refuses them, returns stock to the shelf
        through the ledger, and cancels a membership — all in one transaction.
      </p>

      {!orders.ok ? (
        <p className={styles.muted}>Could not load orders: {orders.error.message}</p>
      ) : orders.data.length === 0 ? (
        <p className={styles.muted}>No paid orders.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Order</th>
              <th>Supporter</th>
              <th>What</th>
              <th>Paid</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.data.map((order) => (
              <tr key={order.id}>
                <td>
                  …{order.id.slice(-6)}
                  <br />
                  <span className={styles.muted}>
                    {new Date(order.placedAt).toLocaleString('en-GB')}
                  </span>
                </td>
                <td>{order.buyer}</td>
                <td>
                  {order.lines.map((l, i) => (
                    <div key={`${order.id}-${i}`}>
                      {l.quantity} × {l.what}
                    </div>
                  ))}
                  {order.ticketsUsed > 0 ? (
                    // The fact that changes the decision, said before anyone clicks.
                    <span className={styles.muted}>
                      {order.ticketsUsed} already used at a gate
                    </span>
                  ) : null}
                </td>
                <td>{formatMinor(order.totalMinor, order.currency)}</td>
                <td className={content.actions}>
                  <RefundButton
                    orderId={order.id}
                    total={formatMinor(order.totalMinor, order.currency)}
                    ticketsUsed={order.ticketsUsed}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
