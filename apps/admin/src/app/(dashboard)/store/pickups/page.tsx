import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { formatMinor } from '@/lib/money';
import styles from '../../dashboard.module.css';
import content from '../../content/content.module.css';
import { CollectedButton } from '../store-controls';

interface Pickup {
  id: string;
  placedAt: string;
  totalMinor: number;
  currency: string;
  buyer: string;
  lines: { sku: string; size: string | null; quantity: number; productSlug: string }[];
}

/**
 * The counter.
 *
 * Oldest first, because that is the order a counter works in and because somebody who ordered
 * on Tuesday should not be behind somebody who ordered this morning.
 *
 * Marking an order collected is refused unless it is genuinely awaiting pickup — the API puts
 * that in the WHERE rather than reading first, so two members of staff pressing the button at
 * the same moment cannot both succeed. The second one would be a second person walking away
 * with the same shirt.
 */
export default async function PickupsPage() {
  await requirePermission('order.read');

  const pickups = await apiFetch<Pickup[]>('/admin/shop/pickups');

  return (
    <>
      <h1 className={styles.heading}>Ready to collect</h1>
      <p className={styles.muted}>
        Paid orders waiting at the ground, oldest first. <Link href="/store">← Shop</Link>
      </p>

      {!pickups.ok ? (
        <p className={styles.muted}>Could not load the queue: {pickups.error.message}</p>
      ) : pickups.data.length === 0 ? (
        <p className={styles.muted}>Nothing waiting.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Order</th>
              <th>Supporter</th>
              <th>Items</th>
              <th>Paid</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pickups.data.map((order) => (
              <tr key={order.id}>
                <td>
                  {/* The last six characters, because that is what fits on a screen and what
                      somebody reads out at a counter. */}
                  …{order.id.slice(-6)}
                  <br />
                  <span className={styles.muted}>
                    {new Date(order.placedAt).toLocaleString('en-GB')}
                  </span>
                </td>
                <td>{order.buyer}</td>
                <td>
                  {order.lines.map((l) => (
                    <div key={l.sku}>
                      {l.quantity} × {l.productSlug}
                      {l.size ? ` (${l.size})` : ''}
                    </div>
                  ))}
                </td>
                <td>{formatMinor(order.totalMinor, order.currency)}</td>
                <td className={content.actions}>
                  <CollectedButton orderId={order.id} buyer={order.buyer} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
