import Link from 'next/link';

import { requirePermission, hasPermission } from '@/lib/dal';
import { listArticles } from '@/lib/content';
import styles from '../dashboard.module.css';
import content from './content.module.css';
import { StatusButtons } from './status-buttons';

export default async function ContentPage() {
  await requirePermission('article.read');
  const canCreate = await hasPermission('article.create');
  const canPublish = await hasPermission('article.publish');

  const result = await listArticles();

  if (!result.ok) {
    // A failed load says what happened and offers a way forward, rather than rendering an
    // empty table that reads as "there are no articles".
    return (
      <>
        <h1 className={styles.heading}>Content</h1>
        <div className={content.errorBox} role="alert">
          <p>Could not load articles: {result.error.message}</p>
          <Link href="/content">Try again</Link>
        </div>
      </>
    );
  }

  const { items } = result.data;

  return (
    <>
      <div className={content.header}>
        <h1 className={styles.heading}>Content</h1>
        {canCreate && (
          <Link href="/content/new" className={content.primaryLink}>
            New article
          </Link>
        )}
      </div>

      {items.length === 0 ? (
        <p className={styles.muted}>No articles yet. Create the first one.</p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Languages</th>
                <th>Updated</th>
                <th><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((article) => (
                <tr key={article.id}>
                  <td>
                    <Link href={`/content/${article.id}`} className={content.titleLink}>
                      {article.title}
                    </Link>
                    <div className={content.slug}>{article.slug}</div>
                  </td>
                  <td>
                    <span className={`${content.status} ${content[article.status]}`}>
                      {article.status}
                    </span>
                  </td>
                  <td>
                    {/* Which languages exist, visible without opening each article —
                        so a missing translation is noticed rather than discovered. */}
                    <span className={content.locales}>
                      {['ar', 'he', 'en'].map((locale) => (
                        <span
                          key={locale}
                          className={
                            article.locales.includes(locale)
                              ? content.localePresent
                              : content.localeMissing
                          }
                          title={
                            article.locales.includes(locale)
                              ? `${locale.toUpperCase()} translated`
                              : `${locale.toUpperCase()} missing`
                          }
                        >
                          {locale}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className={content.date}>
                    {new Date(article.updatedAt).toLocaleDateString('en-GB')}
                  </td>
                  <td>
                    {canPublish && (
                      <StatusButtons
                        id={article.id}
                        status={article.status}
                        publishedAt={article.publishedAt}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
