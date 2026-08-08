import 'server-only';
import { apiFetch } from './api-client';
import type { ApiOk } from './contract';

export type ArticleListItem = ApiOk<'/admin/content/articles'>['items'][number];
export type ArticleDetail = ApiOk<'/admin/content/articles/{id}'>;
export type ArticleTranslation = ArticleDetail['translations'][number];
export type CategoryOption = ApiOk<'/admin/content/categories'>[number];

export const listArticles = (status?: string) => {
  const query = new URLSearchParams({ limit: '50' });
  if (status) query.set('status', status);
  return apiFetch<ApiOk<'/admin/content/articles'>>(`/admin/content/articles?${query}`);
};

export const getArticle = (id: string) =>
  apiFetch<ArticleDetail>(`/admin/content/articles/${id}`);

export const listCategories = () => apiFetch<CategoryOption[]>('/admin/content/categories');
