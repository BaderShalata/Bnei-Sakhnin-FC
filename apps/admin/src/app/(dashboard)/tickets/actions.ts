'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import { requirePermission } from '@/lib/dal';
import { shekelsToMinor } from '@/lib/money';

export interface ActionResult {
  error?: string;
  ok?: boolean;
  /** Shown once, never again: the enrolment token for a newly registered scanner. */
  token?: string;
}

/**
 * Put a ticket on sale.
 *
 * `requirePermission` runs here as well as on the page. A Server Action is a POST endpoint
 * reachable independently of the route that rendered it, so the page's check protects
 * nothing on its own.
 */
export async function createTicketType(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requirePermission('ticket.manage');

  const matchId = String(form.get('matchId') ?? '').trim();
  const key = String(form.get('key') ?? '').trim();
  const nameAr = String(form.get('nameAr') ?? '').trim();
  const priceMinor = shekelsToMinor(String(form.get('price') ?? ''));
  const capacity = Number(form.get('capacity') ?? 0);
  const maxPerUser = Number(form.get('maxPerUser') ?? 6);
  const salesCloseAt = String(form.get('salesCloseAt') ?? '').trim();

  if (!matchId) return { error: 'Choose a match.' };
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(key)) {
    return { error: 'The key must be lowercase letters, numbers and underscores.' };
  }
  if (nameAr.length < 2) return { error: 'The Arabic name is required.' };
  if (priceMinor === null) {
    return { error: 'Enter the price in shekels, for example 45 or 45.50.' };
  }
  if (!Number.isInteger(capacity) || capacity < 1) return { error: 'Enter a capacity.' };
  if (!salesCloseAt) return { error: 'Choose when sales close.' };

  const result = await apiFetch<ApiOk<'/admin/tickets/types', 'post'>>(
    '/admin/tickets/types',
    {
      method: 'POST',
      body: JSON.stringify({
        matchId,
        key,
        nameAr,
        nameHe: String(form.get('nameHe') ?? '').trim() || undefined,
        nameEn: String(form.get('nameEn') ?? '').trim() || undefined,
        priceMinor,
        capacity,
        maxPerUser,
        // The input is local wall-clock with no zone. Sent as an ISO instant so the API and
        // the database agree about which moment "20:00" was — the same trap the article
        // scheduler hit, where a fixture and a deadline drifted by three hours.
        salesCloseAt: new Date(salesCloseAt).toISOString(),
      }),
    },
  );

  if (!result.ok) return { error: result.error.message };

  revalidatePath('/tickets');
  return { ok: true };
}

export async function updateTicketType(
  id: string,
  patch: { priceMinor?: number; capacity?: number; maxPerUser?: number },
): Promise<ActionResult> {
  await requirePermission('inventory.manage');

  const result = await apiFetch(`/admin/tickets/types/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/tickets');
  return { ok: true };
}

export async function closeTicketSales(id: string): Promise<ActionResult> {
  await requirePermission('inventory.manage');

  const result = await apiFetch(`/admin/tickets/types/${id}/close`, { method: 'POST' });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/tickets');
  return { ok: true };
}

/**
 * Enrol a scanner.
 *
 * The token comes back in the action result and is rendered once. It is not revalidated into
 * the page, not stored, and not recoverable — the API keeps only a hash.
 */
export async function enrolScanner(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requirePermission('ticket.manage');

  const label = String(form.get('label') ?? '').trim();
  if (label.length < 2) return { error: 'Give the device a name you will recognise.' };

  const result = await apiFetch<ApiOk<'/admin/scanner-devices', 'post'>>(
    '/admin/scanner-devices',
    {
      method: 'POST',
      body: JSON.stringify({ label }),
    },
  );
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/tickets/scanners');
  return { ok: true, token: result.data.token };
}

export async function revokeScanner(id: string, reason: string): Promise<ActionResult> {
  await requirePermission('ticket.manage');

  const result = await apiFetch(`/admin/scanner-devices/${id}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/tickets/scanners');
  return { ok: true };
}
