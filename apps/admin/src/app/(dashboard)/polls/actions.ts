'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import { requirePermission } from '@/lib/dal';

export interface ActionResult {
  error?: string;
  ok?: boolean;
}

/**
 * Open a Man of the Match poll.
 *
 * `requirePermission` runs here as well as on the page. A Server Action is a POST endpoint
 * reachable independently of the route that rendered it, so the page's check protects
 * nothing on its own — this is the enforcement point on the admin side, and the API checks
 * again regardless.
 */
export async function createMotmPoll(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requirePermission('match.manage');

  const matchId = String(form.get('matchId') ?? '').trim();
  const questionAr = String(form.get('questionAr') ?? '').trim();
  const hoursOpen = Number(form.get('hoursOpen') ?? 48);

  if (!matchId) return { error: 'Choose a match.' };
  if (questionAr.length < 3) return { error: 'The Arabic question is required.' };

  const result = await apiFetch<ApiOk<'/admin/polls/motm', 'post'>>('/admin/polls/motm', {
    method: 'POST',
    body: JSON.stringify({
      matchId,
      questionAr,
      questionHe: String(form.get('questionHe') ?? '').trim() || undefined,
      questionEn: String(form.get('questionEn') ?? '').trim() || undefined,
      hoursOpen,
    }),
  });

  if (!result.ok) return { error: result.error.message };

  revalidatePath('/polls');
  return { ok: true };
}

export async function setPollStatus(id: string, status: string): Promise<ActionResult> {
  await requirePermission('match.manage');

  const result = await apiFetch(`/admin/polls/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/polls');
  return { ok: true };
}
