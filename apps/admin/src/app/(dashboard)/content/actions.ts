'use server';

import { revalidatePath } from 'next/cache';

import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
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
  const coverImageId = String(formData.get('coverImageId') ?? '').trim();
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
    ...(coverImageId ? { coverImageId } : {}),
    isFeatured,
    translations,
  };

  const result = id
    ? await apiFetch<ApiOk<'/admin/content/articles/{id}', 'put'>>(
        `/admin/content/articles/${id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ ...payload, version }),
        },
      )
    : await apiFetch<ApiOk<'/admin/content/articles', 'post'>>('/admin/content/articles', {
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
  status: 'draft' | 'scheduled' | 'published' | 'archived',
  /** ISO instant. Required when scheduling; the API rejects a past or missing one. */
  publishAt?: string,
): Promise<{ error?: string }> {
  await requirePermission('article.publish');

  const result = await apiFetch(`/admin/content/articles/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(status === 'scheduled' ? { status, publishAt } : { status }),
  });

  if (!result.ok) return { error: result.error.message };

  revalidatePath('/content');
  revalidatePath(`/content/${id}`);
  return {};
}

/** Deletes an article: gone from every list, the public feed and search. */
export async function deleteArticle(id: string): Promise<{ error?: string }> {
  // Its own permission. An editor trusted to publish is not thereby trusted to delete.
  await requirePermission('article.delete');

  const result = await apiFetch(`/admin/content/articles/${id}`, { method: 'DELETE' });
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/content');
  return {};
}

export type UploadTicket = ApiOk<'/admin/media/upload-url', 'post'>;

/**
 * Request a presigned upload URL.
 *
 * A server action rather than a direct call from the browser, because the API token lives
 * in an httpOnly cookie that client JavaScript deliberately cannot read. The presigned URL
 * it returns is the only thing the browser needs, and it is a short-lived write capability
 * for one specific object.
 */
export async function requestImageUpload(
  mimeType: string,
  sizeBytes: number,
): Promise<{ ticket?: UploadTicket; error?: string }> {
  await requirePermission('media.upload');

  const result = await apiFetch<UploadTicket>('/admin/media/upload-url', {
    method: 'POST',
    body: JSON.stringify({ mimeType, sizeBytes }),
  });

  return result.ok ? { ticket: result.data } : { error: result.error.message };
}

/** Confirm an upload once the bytes are in storage. This is where the API verifies them. */
export async function confirmImageUpload(
  assetId: string,
  altText: { ar?: string; he?: string; en?: string },
): Promise<{ url?: string; error?: string }> {
  await requirePermission('media.upload');

  const result = await apiFetch<ApiOk<'/admin/media/{id}/confirm', 'post'>>(
    `/admin/media/${assetId}/confirm`,
    {
      method: 'POST',
      body: JSON.stringify({
        altTextAr: altText.ar,
        altTextHe: altText.he,
        altTextEn: altText.en,
      }),
    },
  );

  return result.ok ? { url: result.data.url } : { error: result.error.message };
}
