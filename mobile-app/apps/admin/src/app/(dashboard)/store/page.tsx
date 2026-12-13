import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import { formatMinor } from '@/lib/money';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import {
  AddVariantForm,
  CreateProductForm,
  ProductStatusButtons,
  StockControl,
} from './store-controls';
import { ConfirmDelete } from '../confirm-delete';
import { deleteProduct } from './actions';

type AdminProduct = ApiOk<'/admin/shop/products'>[number];

/**
 * The club shop.
 *
 * Two things on this page are deliberate and worth reading as design rather than as
 * omissions:
 *
 * - **There is no editable stock field.** Stock moves through a ledger — "twelve arrived", "I
 *   counted the shelf and there are nine" — and never by typing a new number over the old
 *   one. `inventory_movements` is append-only at the database, so a figure nobody can explain
 *   is not reachable from here or from anywhere else.
 * - **Reserved is shown separately from on hand.** They are different facts: reserved is
 *   somebody part-way through paying, and folding it into one number would make a busy five
 *   minutes look like a stock problem.
 */
export default async function StorePage() {
  await requirePermission('product.manage');

  const [products, categories] = await Promise.all([
    apiFetch<AdminProduct[]>('/admin/shop/products'),
    apiFetch<ApiOk<'/shop/categories'>>('/shop/categories?locale=en'),
  ]);

  return (
    <>
      <h1 className={styles.heading}>Shop</h1>
      <p className={styles.muted}>
        Pickup only. Orders are collected at the ground — there is no delivery, by decision
        rather than by omission. <Link href="/store/pickups">Ready to collect →</Link>
      </p>

      {!products.ok ? (
        <p className={styles.muted}>Could not load the shop: {products.error.message}</p>
      ) : products.data.length === 0 ? (
        <p className={styles.muted}>Nothing in the shop yet.</p>
      ) : (
        products.data.map((product) => (
          <section
            key={product.id}
            className={styles.card}
            style={{ marginBottom: '1.25rem' }}
          >
            <h2 className={styles.cardTitle}>
              {product.name}{' '}
              <span className={styles.muted}>
                {product.slug} · {product.status}
                {product.status === 'active' && product.totalAvailable === 0
                  ? ' · sold out'
                  : ''}
                {product.lowStock ? ' · low stock' : ''}
              </span>
            </h2>

            {product.variants.length === 0 ? (
              <p className={styles.muted}>
                No sizes yet. A product cannot go on sale until it has one — a page with
                nothing to buy is a page a supporter arrives at and leaves.
              </p>
            ) : (
              <table className={content.table}>
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Stock code</th>
                    <th>Price</th>
                    <th>On hand</th>
                    <th>Reserved</th>
                    <th>Sellable</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {product.variants.map((v) => (
                    <tr key={v.id}>
                      <td>{v.size ?? v.colour ?? 'One size'}</td>
                      <td>{v.sku}</td>
                      <td>{formatMinor(v.priceMinor, product.currency)}</td>
                      <td>{v.onHand}</td>
                      <td>
                        {/* Not stock trouble — somebody is part-way through paying. */}
                        {v.reserved}
                      </td>
                      <td>{v.available}</td>
                      <td className={content.actions}>
                        <StockControl variantId={v.id} onHand={v.onHand} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.5rem' }}>
              <AddVariantForm productId={product.id} />
              <div className={content.actions}>
                <ProductStatusButtons id={product.id} status={product.status} />
                <ConfirmDelete
                  id={product.id}
                  name={product.name}
                  note="It leaves the shop; orders already placed keep their details."
                  action={deleteProduct}
                />
              </div>
            </div>
          </section>
        ))
      )}

      <h2 className={styles.cardTitle} style={{ marginTop: '2rem' }}>
        Add a product
      </h2>
      <CreateProductForm categories={categories.ok ? categories.data : []} />
    </>
  );
}
