'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import { requirePermission } from '@/lib/dal';
import { shekelsToMinor } from '@/lib/money';

export interface ActionResult {
  error?: string;
  ok?: boolean;
}

export async function createProduct(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requirePermission('product.manage');

  const slug = String(form.get('slug') ?? '').trim();
  const nameAr = String(form.get('nameAr') ?? '').trim();
  const fromPriceMinor = shekelsToMinor(String(form.get('price') ?? ''));

  if (!/^[a-z0-9][a-z0-9-]{1,138}$/.test(slug)) {
    return { error: 'The slug must be lowercase letters, numbers and hyphens.' };
  }
  if (nameAr.length < 2) return { error: 'The Arabic name is required.' };
  if (fromPriceMinor === null) {
    return { error: 'Enter the price in shekels, for example 249 or 249.90.' };
  }

  const result = await apiFetch<ApiOk<'/admin/shop/products', 'post'>>(
    '/admin/shop/products',
    {
      method: 'POST',
      body: JSON.stringify({
        slug,
        nameAr,
        nameHe: String(form.get('nameHe') ?? '').trim() || undefined,
        nameEn: String(form.get('nameEn') ?? '').trim() || undefined,
        descriptionAr: String(form.get('descriptionAr') ?? '').trim() || undefined,
        categorySlug: String(form.get('categorySlug') ?? '').trim() || undefined,
        fromPriceMinor,
      }),
    },
  );

  if (!result.ok) return { error: result.error.message };

  revalidatePath('/store');
  return { ok: true };
}

export async function setProductStatus(
  id: string,
  status: 'draft' | 'active' | 'archived',
): Promise<ActionResult> {
  await requirePermission('product.manage');

  const result = await apiFetch(`/admin/shop/products/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/store');
  return { ok: true };
}

/**
 * Deletes a product from the shop. The API archives it and keeps the row, so orders already
 * placed and the stock history still read in full.
 */
export async function deleteProduct(id: string): Promise<ActionResult> {
  await requirePermission('product.manage');

  const result = await apiFetch(`/admin/shop/products/${id}`, { method: 'DELETE' });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/store');
  return { ok: true };
}

export async function addVariant(
  productId: string,
  input: { sku: string; size?: string; price: string; openingStock: number },
): Promise<ActionResult> {
  await requirePermission('product.manage');

  const priceMinor = shekelsToMinor(input.price);
  if (priceMinor === null) return { error: 'Enter the price in shekels.' };
  if (input.sku.trim().length < 2) return { error: 'A stock code is required.' };

  const result = await apiFetch(`/admin/shop/products/${productId}/variants`, {
    method: 'POST',
    body: JSON.stringify({
      sku: input.sku.trim(),
      size: input.size?.trim() || undefined,
      priceMinor,
      openingStock: input.openingStock,
    }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/store');
  return { ok: true };
}

/**
 * Move stock.
 *
 * A delta and a reason, never a new absolute figure. The API has no "set to N" either: the
 * ledger is what reconciles against the shelf, and a number that arrived without a movement
 * is a number nobody can explain.
 */
export async function moveStock(
  variantId: string,
  delta: number,
  reason: 'received' | 'adjustment' | 'returned',
  note?: string,
): Promise<ActionResult> {
  await requirePermission('product.manage');

  if (!Number.isInteger(delta) || delta === 0) return { error: 'Say how many, up or down.' };

  const result = await apiFetch(`/admin/shop/variants/${variantId}/stock`, {
    method: 'POST',
    body: JSON.stringify({ delta, reason, note: note?.trim() || undefined }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/store');
  return { ok: true };
}

export async function markCollected(orderId: string): Promise<ActionResult> {
  await requirePermission('order.fulfil');

  const result = await apiFetch(`/admin/shop/orders/${orderId}/collected`, { method: 'POST' });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/store/pickups');
  return { ok: true };
}
