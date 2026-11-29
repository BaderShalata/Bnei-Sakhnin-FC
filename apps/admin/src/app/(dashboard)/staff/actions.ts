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

/**
 * Only languages actually filled in are sent — a blank tab is not a translation.
 *
 * Both fields travel together. A staff member with a name but no role title would render
 * as a person with no job on the club page, which reads as a data error to a supporter.
 */
function collectTranslations(formData: FormData) {
  const out: { locale: string; fullName: string; roleName: string }[] = [];
  for (const locale of LOCALES) {
    const fullName = String(formData.get(`fullName_${locale}`) ?? '').trim();
    const roleName = String(formData.get(`roleName_${locale}`) ?? '').trim();
    if (!fullName && !roleName) continue;
    out.push({ locale, fullName, roleName });
  }
  return out;
}

export async function saveStaff(_prev: SaveState, formData: FormData): Promise<SaveState> {
  // Checked here, not only in the page: a Server Action is a POST endpoint reachable
  // independently of routing.
  await requirePermission('player.manage');

  const id = String(formData.get('id') ?? '');
  const translations = collectTranslations(formData);

  if (translations.length === 0) {
    return { error: 'Fill in a name in at least one language.' };
  }
  const incomplete = translations.find((t) => !t.fullName || !t.roleName);
  if (incomplete) {
    return {
      error: `The ${incomplete.locale.toUpperCase()} version needs both a name and a role title. Clear the tab entirely to leave that language out.`,
    };
  }

  const sortOrderRaw = String(formData.get('sortOrder') ?? '').trim();
  const photoAssetId = String(formData.get('photoAssetId') ?? '').trim();

  const payload = {
    slug: String(formData.get('slug') ?? '').trim(),
    role: String(formData.get('role') ?? 'assistant_coach'),
    ...(photoAssetId ? { photoAssetId } : {}),
    ...(sortOrderRaw ? { sortOrder: Number(sortOrderRaw) } : {}),
    isActive: formData.get('isActive') === 'on',
    translations,
  };

  // No version field, unlike players: the API does not use optimistic locking on staff,
  // because the list is edited rarely and by one person.
  const result = id
    ? await apiFetch<ApiOk<'/admin/squad/staff/{id}', 'put'>>(`/admin/squad/staff/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
    : await apiFetch<ApiOk<'/admin/squad/staff', 'post'>>('/admin/squad/staff', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

  // The API's conflict messages name the clashing slug and explain what to do; passing
  // them through beats replacing them with a generic failure.
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/staff');
  return { savedId: result.data.id };
}
