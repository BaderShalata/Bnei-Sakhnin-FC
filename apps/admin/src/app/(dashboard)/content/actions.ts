'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import { requirePermission } from '@/lib/dal';

export interface SaveState {
  error?: string;
  savedId?: string;
}

interface TranslationInput {
  locale: string;
  title: string;
  summary: string;
  body: string;
}

/** Only languages the editor actually filled in are sent — a blank tab is not a
 *  translation, and saving one would publish an empty article in that language. */
function collectTranslations(formData: FormData): TranslationInput[] {
  const out: TranslationInput[] = [];
  for (const locale of ['ar', 'he', 'en']) {
    const title = String(formData.get(`title_${locale}`) ?? '').trim();
    const body = String(formData.get(`body_${locale}`) ?? '').trim();
    if (!title && !body) continue;
    out.push({
      locale,
      title,
      summary: String(formData.get(`summary_${locale}`) ?? '').trim(),
      body,
    });
  }
  return out;
}

export async function saveArticle(_prev: SaveState, formData: FormData): Promise<SaveState> {
  // Checked here, not only in the page. A Server Action is a POST endpoint reachable
  // independently of routing, so it verifies for itself.
  await requirePermission('article.update');

  const id = String(formData.get('id') ?? '');
  const version = Number(formData.get('version') ?? 0);
  const slug = String(formData.get('slug') ?? '').trim();
  const categorySlug = String(formData.get('categorySlug') ?? '');
  const isFeatured = formData.get('isFeatured') === 'on';
  const translations = collectTranslations(formData);

  if (translations.length === 0) {
    return { error: 'Fill in at least one language before saving.' };
  }
  const incomplete = translations.find((t) => !t.title || !t.body);
  if (incomplete) {
    return {
      error: `The ${incomplete.locale.toUpperCase()} version needs both a title and a body. Clear the tab entirely to leave that language out.`,
    };
  }

  const payload = {
    slug,
    ...(categorySlug ? { categorySlug } : {}),
    isFeatured,
    translations,
  };

  const result = id
    ? await apiFetch<{ id: string }>(`/admin/content/articles/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...payload, version }),
      })
    : await apiFetch<{ id: string }>('/admin/content/articles', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

  if (!result.ok) {
    // The conflict message from the API explains what happened and what to do; passing it
    // through beats replacing it with a generic failure.
    return { error: result.error.message };
  }

  revalidatePath('/content');
  return { savedId: result.data.id };
}

export async function setArticleStatus(
  id: string,
  status: 'draft' | 'published' | 'archived',
): Promise<{ error?: string }> {
  await requirePermission('article.publish');

  const result = await apiFetch(`/admin/content/articles/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

  if (!result.ok) return { error: result.error.message };

  revalidatePath('/content');
  revalidatePath(`/content/${id}`);
  return {};
}
