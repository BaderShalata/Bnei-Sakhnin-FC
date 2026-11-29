import { requirePermission } from '@/lib/dal';
import { listCategories } from '@/lib/content';
import { ArticleEditor } from '../article-editor';
import styles from '../../dashboard.module.css';

export default async function NewArticlePage() {
  await requirePermission('article.create');
  const categories = await listCategories();

  return (
    <>
      <h1 className={styles.heading}>New article</h1>
      <p className={styles.muted}>Created as a draft. Publishing is a separate step.</p>
      <ArticleEditor categories={categories.ok ? categories.data : []} />
    </>
  );
}
