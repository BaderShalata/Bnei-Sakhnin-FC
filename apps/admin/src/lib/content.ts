import 'server-only';
import { apiFetch } from './api-client';

export interface ArticleListItem {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
  version: number;
  isFeatured: boolean;
  publishedAt: string | null;
  updatedAt: string;
  categorySlug: string | null;
  locales: string[];
}

export interface ArticleTranslation {
  locale: string;
  title: string;
  summary: string | null;
  body: string;
}

export interface ArticleDetail {
  id: string;
  slug: string;
  coverImage: { id: string; url: string; altText: string | null } | null;
  status: ArticleListItem['status'];
  version: number;
  isFeatured: boolean;
  categorySlug: string | null;
  publishedAt: string | null;
  translations: ArticleTranslation[];
}

export interface CategoryOption {
  slug: string;
  names: Record<string, string>;
}

export const listArticles = (status?: string) => {
  const query = new URLSearchParams({ limit: '50' });
  if (status) query.set('status', status);
  return apiFetch<{ items: ArticleListItem[]; nextCursor: string | null }>(
    `/admin/content/articles?${query}`,
  );
};

export const getArticle = (id: string) =>
  apiFetch<ArticleDetail>(`/admin/content/articles/${id}`);

export const listCategories = () =>
  apiFetch<CategoryOption[]>('/admin/content/categories');
