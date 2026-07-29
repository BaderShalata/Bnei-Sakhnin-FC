import Link from 'next/link';
import { notFound } from 'next/navigation';

import { requirePermission } from '@/lib/dal';
import { getArticle, listCategories } from '@/lib/content';
import { ArticleEditor } from '../article-editor';
import styles from '../../dashboard.module.css';

export default async function EditArticlePage({
  params,
}: {
  // Promise in Next 16 — the synchronous form was removed.
  params: Promise<{ id: string }>;
}) {
  await requirePermission('article.update');
  const { id } = await params;

  const [article, categories] = await Promise.all([getArticle(id), listCategories()]);
  if (!article.ok) notFound();

  return (
    <>
      <h1 className={styles.heading}>Edit article</h1>
      <p className={styles.muted}>
        {article.data.status} · version {article.data.version} ·{' '}
        <Link href={`/content/${id}/preview`}>Preview</Link>
      </p>
      <ArticleEditor
        article={article.data}
        categories={categories.ok ? categories.data : []}
      />
    </>
  );
}
