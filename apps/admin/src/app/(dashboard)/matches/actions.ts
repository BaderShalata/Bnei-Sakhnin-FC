'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import { requirePermission } from '@/lib/dal';

export interface OperatorResult {
  error?: string;
  homeScore?: number;
  awayScore?: number;
}

/**
 * Every action re-checks the permission for itself.
 *
 * A Server Action is a POST endpoint reachable independently of the page that renders it,
 * so the page's own check protects nothing here.
 */
export async function setMatchStatus(
  matchId: string,
  status: string,
): Promise<OperatorResult> {
  await requirePermission('match.operate');
  const result = await apiFetch<{ homeScore: number; awayScore: number }>(
    `/admin/football/matches/${matchId}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
  );
  if (!result.ok) return { error: result.error.message };
  revalidatePath(`/matches/${matchId}`);
  return result.data;
}

export async function addMatchEvent(
  matchId: string,
  input: { type: string; minute: number; stoppageMinute?: number; teamId?: string },
): Promise<OperatorResult> {
  await requirePermission('match.operate');
  const result = await apiFetch<{ homeScore: number; awayScore: number }>(
    `/admin/football/matches/${matchId}/events`,
    { method: 'POST', body: JSON.stringify(input) },
  );
  if (!result.ok) return { error: result.error.message };
  revalidatePath(`/matches/${matchId}`);
  return result.data;
}

export async function retractMatchEvent(
  matchId: string,
  eventId: string,
  reason: string,
): Promise<OperatorResult> {
  await requirePermission('match.operate');
  const result = await apiFetch<{ homeScore: number; awayScore: number }>(
    `/admin/football/matches/${matchId}/events/${eventId}`,
    { method: 'DELETE', body: JSON.stringify({ reason }) },
  );
  if (!result.ok) return { error: result.error.message };
  revalidatePath(`/matches/${matchId}`);
  return result.data;
}
