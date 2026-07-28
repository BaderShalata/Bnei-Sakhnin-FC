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

export const listArticles = () =>
  apiFetch<{ items: ArticleListItem[]; nextCursor: string | null }>(
    '/admin/content/articles?limit=50',
  );

export const getArticle = (id: string) =>
  apiFetch<ArticleDetail>(`/admin/content/articles/${id}`);

export const listCategories = () =>
  apiFetch<CategoryOption[]>('/admin/content/categories');
