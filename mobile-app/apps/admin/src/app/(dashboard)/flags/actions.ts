'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import { requirePermission } from '@/lib/dal';

export interface ActionResult {
  error?: string;
  ok?: boolean;
}

/**
 * Turn a flag on or off.
 *
 * The reason is required at every layer, because a flag is a launch decision and "who turned
 * this on and on what basis" is a question somebody will eventually ask — most likely on the
 * day it goes wrong.
 */
export async function setFlag(
  key: string,
  isEnabled: boolean,
  reason: string,
): Promise<ActionResult> {
  await requirePermission('feature_flag.manage');

  if (reason.trim().length < 3) {
    return { error: 'Say why. Turning a flag is a launch decision.' };
  }

  const result = await apiFetch(`/admin/flags/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    body: JSON.stringify({ isEnabled, reason }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/flags');
  return { ok: true };
}

/** The emergency stop. Overrides `isEnabled` entirely. */
export async function setKillSwitch(
  key: string,
  killSwitch: boolean,
  reason: string,
): Promise<ActionResult> {
  await requirePermission('feature_flag.manage');

  if (reason.trim().length < 3) return { error: 'Say why.' };

  const result = await apiFetch(`/admin/flags/${encodeURIComponent(key)}/kill-switch`, {
    method: 'PATCH',
    body: JSON.stringify({ killSwitch, reason }),
  });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/flags');
  return { ok: true };
}
