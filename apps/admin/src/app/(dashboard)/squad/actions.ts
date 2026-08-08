'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import { requirePermission } from '@/lib/dal';

export interface SaveState {
  error?: string;
  savedId?: string;
}

const LOCALES = ['ar', 'he', 'en'] as const;

/** Only languages actually filled in are sent — a blank tab is not a translation. */
function collectTranslations(formData: FormData) {
  const out: { locale: string; fullName: string; shortName: string; biography?: string }[] =
    [];
  for (const locale of LOCALES) {
    const fullName = String(formData.get(`fullName_${locale}`) ?? '').trim();
    const shortName = String(formData.get(`shortName_${locale}`) ?? '').trim();
    const biography = String(formData.get(`biography_${locale}`) ?? '').trim();
    if (!fullName && !shortName && !biography) continue;
    out.push({ locale, fullName, shortName, ...(biography ? { biography } : {}) });
  }
  return out;
}

export async function savePlayer(_prev: SaveState, formData: FormData): Promise<SaveState> {
  // Checked here, not only in the page: a Server Action is a POST endpoint reachable
  // independently of routing.
  await requirePermission('player.manage');

  const id = String(formData.get('id') ?? '');
  const version = Number(formData.get('version') ?? 0);
  const translations = collectTranslations(formData);

  if (translations.length === 0) {
    return { error: 'Fill in a name in at least one language.' };
  }
  const incomplete = translations.find((t) => !t.fullName || !t.shortName);
  if (incomplete) {
    return {
      error: `The ${incomplete.locale.toUpperCase()} version needs both a full name and a short name. Clear the tab entirely to leave that language out.`,
    };
  }

  const squadNumberRaw = String(formData.get('squadNumber') ?? '').trim();
  const heightRaw = String(formData.get('heightCm') ?? '').trim();
  const dobRaw = String(formData.get('dateOfBirth') ?? '').trim();
  const nationality = String(formData.get('nationality') ?? '')
    .trim()
    .toUpperCase();
  const photoAssetId = String(formData.get('photoAssetId') ?? '').trim();

  const payload = {
    slug: String(formData.get('slug') ?? '').trim(),
    position: String(formData.get('position') ?? 'midfielder'),
    ...(squadNumberRaw ? { squadNumber: Number(squadNumberRaw) } : {}),
    ...(nationality ? { nationality } : {}),
    ...(heightRaw ? { heightCm: Number(heightRaw) } : {}),
    ...(dobRaw ? { dateOfBirth: dobRaw } : {}),
    ...(photoAssetId ? { photoAssetId } : {}),
    isActive: formData.get('isActive') === 'on',
    translations,
  };

  const result = id
    ? await apiFetch<ApiOk<'/admin/squad/players/{id}', 'put'>>(`/admin/squad/players/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...payload, version }),
      })
    : await apiFetch<ApiOk<'/admin/squad/players', 'post'>>('/admin/squad/players', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

  // The API's conflict messages name the clashing player and explain what to do; passing
  // them through beats replacing them with a generic failure.
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/squad');
  return { savedId: result.data.id };
}
