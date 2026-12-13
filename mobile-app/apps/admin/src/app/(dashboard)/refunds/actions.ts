'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import { requirePermission } from '@/lib/dal';

export interface ActionResult {
  error?: string;
  ok?: boolean;
}

/**
 * Refund an order.
 *
 * `order.refund` rather than `order.read`: seeing what could be refunded and actually
 * refunding it are different decisions, and the second one moves money.
 */
export async function refundOrder(orderId: string, reason: string): Promise<ActionResult> {
  await requirePermission('order.refund');

  if (reason.trim().length < 3) {
    return { error: 'Say why. It is the line an accountant reads later.' };
  }

  const result = await apiFetch(`/admin/refunds/${orderId}`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/refunds');
  return { ok: true };
}
