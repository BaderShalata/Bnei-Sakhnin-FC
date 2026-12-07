import Link from 'next/link';
import { notFound } from 'next/navigation';

import { hasPermission, requirePermission } from '@/lib/dal';
import { getArticle, listCategories } from '@/lib/content';
import { ConfirmDelete } from '../../confirm-delete';
import { deleteArticle } from '../actions';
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

  const [article, categories, canDelete] = await Promise.all([
    getArticle(id),
    listCategories(),
    hasPermission('article.delete'),
  ]);
  if (!article.ok) notFound();
  const title =
    article.data.translations.find((t) => t.locale === 'ar')?.title ??
    article.data.translations[0]?.title ??
    article.data.slug;

  return (
    <>
      <h1 className={styles.heading}>Edit article</h1>
      <p className={styles.muted}>
        {article.data.status} · version {article.data.version} ·{' '}
        <Link href={`/content/${id}/preview`}>Preview</Link>
      </p>
      {canDelete && (
        <p>
          <ConfirmDelete
            id={id}
            name={title}
            note="Supporters stop seeing it at once."
            action={deleteArticle}
            after="/content"
          />
        </p>
      )}
      <ArticleEditor
        article={article.data}
        categories={categories.ok ? categories.data : []}
      />
    </>
  );
}
