'use client';

import { useActionState, useState, useTransition } from 'react';

import {
  addVariant,
  createProduct,
  markCollected,
  moveStock,
  setProductStatus,
  type ActionResult,
} from './actions';
import styles from '../dashboard.module.css';

export function CreateProductForm({
  categories,
}: {
  categories: { slug: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(createProduct, {});

  return (
    <form action={action} className={styles.card} style={{ display: 'grid', gap: '0.75rem' }}>
      <label>
        Slug
        <input
          name="slug"
          required
          placeholder="home-shirt-2026"
          pattern="[a-z0-9][a-z0-9-]*"
        />
        <span className={styles.muted}>
          Appears in the app’s URL for this product. It should not change once anyone has
          bought one.
        </span>
      </label>

      <label>
        Name (Arabic, required)
        <input name="nameAr" required dir="rtl" />
      </label>

      <label>
        Name (Hebrew)
        <input name="nameHe" dir="rtl" />
      </label>

      <label>
        Name (English)
        <input name="nameEn" />
      </label>

      <label>
        Description (Arabic)
        <textarea name="descriptionAr" dir="rtl" rows={3} />
      </label>

      <label>
        Category
        <select name="categorySlug" defaultValue="">
          <option value="">None</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Price from (₪)
        <input name="price" required inputMode="decimal" defaultValue="249" />
        <span className={styles.muted}>
          A shop-window figure. Each size carries its own real price, and that is what a
          supporter is charged.
        </span>
      </label>

      {state.error ? (
        <p role="alert" className={styles.muted}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p className={styles.muted}>
          Created as a draft. Add at least one size, then put it on sale.
        </p>
      ) : null}

      <button type="submit" disabled={pending}>
        {pending ? 'Creating…' : 'Create product'}
      </button>
    </form>
  );
}

/** Draft ⇄ on sale ⇄ archived. */
export function ProductStatusButtons({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const next = status === 'active' ? 'draft' : 'active';

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await setProductStatus(id, next);
            // Says why rather than doing nothing visible — most often "add at least one size
            // before putting this on sale", which is fixable in ten seconds.
            setError(result.error ?? null);
          })
        }
      >
        {pending ? '…' : next === 'active' ? 'Put on sale' : 'Take off sale'}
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

export function AddVariantForm({ productId }: { productId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [size, setSize] = useState('');
  const [price, setPrice] = useState('249');
  const [stock, setStock] = useState(20);

  return (
    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
      <input
        value={sku}
        onChange={(e) => setSku(e.target.value)}
        placeholder="Stock code"
        aria-label="Stock code"
        style={{ width: '10rem' }}
      />
      <input
        value={size}
        onChange={(e) => setSize(e.target.value)}
        placeholder="Size"
        aria-label="Size"
        style={{ width: '4rem' }}
      />
      <input
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        placeholder="₪"
        aria-label="Price in shekels"
        style={{ width: '5rem' }}
      />
      <input
        type="number"
        min={0}
        value={stock}
        onChange={(e) => setStock(Number(e.target.value))}
        aria-label="Opening stock"
        style={{ width: '5rem' }}
      />
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await addVariant(productId, {
              sku,
              size,
              price,
              openingStock: stock,
            });
            setError(result.error ?? null);
            if (!result.error) setSku('');
          })
        }
      >
        {pending ? '…' : 'Add size'}
      </button>
      {error ? (
        <span role="alert" className={styles.muted}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Move stock in or out.
 *
 * Two buttons and a number, rather than an editable stock field. There is no "set to 40"
 * anywhere in this system — the ledger is what reconciles against the shelf, so the question
 * is always "how many arrived" or "what did you count", never "what should it say".
 */
export function StockControl({ variantId, onHand }: { variantId: string; onHand: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState(10);

  const move = (delta: number, reason: 'received' | 'adjustment') =>
    start(async () => {
      const result = await moveStock(
        variantId,
        delta,
        reason,
        reason === 'adjustment' ? 'Counted the shelf' : 'Delivery',
      );
      setError(result.error ?? null);
    });

  return (
    <>
      <input
        type="number"
        min={1}
        max={10000}
        value={amount}
        aria-label={`Quantity to move, currently ${onHand} on hand`}
        style={{ width: '4.5rem' }}
        onChange={(e) => setAmount(Number(e.target.value))}
      />
      <button
        type="button"
        disabled={pending || amount < 1}
        onClick={() => move(amount, 'received')}
      >
        {pending ? '…' : 'Received'}
      </button>
      <button
        type="button"
        disabled={pending || amount < 1}
        onClick={() => move(-amount, 'adjustment')}
      >
        Lost / miscount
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

/** Hand an order over the counter. */
export function CollectedButton({ orderId, buyer }: { orderId: string; buyer: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Hand this order to ${buyer}?`)) return;
          start(async () => {
            const result = await markCollected(orderId);
            setError(result.error ?? null);
          });
        }}
      >
        {pending ? '…' : 'Collected'}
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
