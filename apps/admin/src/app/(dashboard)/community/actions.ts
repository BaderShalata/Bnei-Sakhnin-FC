'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import { requirePermission } from '@/lib/dal';

export interface ActionResult {
  error?: string;
  ok?: boolean;
}

/**
 * Hide, remove or restore.
 *
 * The reason is required here as well as in the API as well as in the database. Three layers
 * saying the same thing looks redundant until somebody adds a fourth caller: this is the
 * record that answers "who took this down and on what grounds" weeks later, in front of a
 * supporter who disagrees with it.
 */
export async function moderate(
  target: { postId?: string; commentId?: string },
  action: 'hide' | 'remove' | 'restore',
  reason: string,
  note?: string,
): Promise<ActionResult> {
  await requirePermission('community.moderate');

  if (reason.trim().length < 3) {
    return { error: 'Say why. This is the record of the decision.' };
  }

  const result = await apiFetch('/admin/community/act', {
    method: 'POST',
    body: JSON.stringify({ ...target, action, reason, note }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community');
  return { ok: true };
}

export async function dismissReport(reportId: string, reason: string): Promise<ActionResult> {
  await requirePermission('community.moderate');

  if (reason.trim().length < 3) return { error: 'Say why the report was dismissed.' };

  const result = await apiFetch(`/admin/community/reports/${reportId}/dismiss`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community');
  return { ok: true };
}

/**
 * Stop somebody posting.
 *
 * A separate permission from the rest — `community.ban` — because it acts on a person rather
 * than on a piece of content, and because a rota of volunteer moderators is not the same set
 * of people who should be able to bar somebody indefinitely.
 */
export async function suspendSupporter(
  userId: string,
  reason: string,
  days: number | null,
): Promise<ActionResult> {
  await requirePermission('community.ban');

  if (reason.trim().length < 3) return { error: 'Say why. This is the record.' };

  const result = await apiFetch(`/admin/community/suspend/${userId}`, {
    method: 'POST',
    body: JSON.stringify({ reason, ...(days === null ? {} : { days }) }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community');
  revalidatePath('/community/suspensions');
  return { ok: true };
}

export async function liftSuspension(userId: string, reason: string): Promise<ActionResult> {
  await requirePermission('community.ban');

  if (reason.trim().length < 3) return { error: 'Say why the suspension was lifted.' };

  const result = await apiFetch(`/admin/community/suspend/${userId}/lift`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community/suspensions');
  return { ok: true };
}

export async function addBlockedWord(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requirePermission('community.moderate');

  const word = String(form.get('word') ?? '').trim();
  const severity = String(form.get('severity') ?? 'flag');

  if (word.length < 2) return { error: 'That is too short to be a word.' };

  const result = await apiFetch('/admin/community/words', {
    method: 'POST',
    body: JSON.stringify({ word, severity }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community/words');
  return { ok: true };
}

export async function removeBlockedWord(word: string): Promise<ActionResult> {
  await requirePermission('community.moderate');

  const result = await apiFetch(`/admin/community/words/${encodeURIComponent(word)}`, {
    method: 'DELETE',
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community/words');
  return { ok: true };
}

export async function decideAppeal(
  appealId: string,
  outcome: 'upheld' | 'overturned',
  note: string,
): Promise<ActionResult> {
  await requirePermission('community.moderate');

  if (note.trim().length < 3) {
    return { error: 'Write the note — it is the reply the supporter reads.' };
  }

  const result = await apiFetch(`/admin/community/appeals/${appealId}/decide`, {
    method: 'POST',
    body: JSON.stringify({ outcome, note }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/community/appeals');
  return { ok: true };
}
