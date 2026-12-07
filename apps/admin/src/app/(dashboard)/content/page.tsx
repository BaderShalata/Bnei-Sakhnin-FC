import Link from 'next/link';

import { requirePermission, hasPermission } from '@/lib/dal';
import { listArticles } from '@/lib/content';
import styles from '../dashboard.module.css';
import content from './content.module.css';
import { ConfirmDelete } from '../confirm-delete';
import { deleteArticle } from './actions';
import { StatusButtons } from './status-buttons';

/** Matches the ArticleStatus enum. The API refuses anything else. */
const STATUSES = ['draft', 'scheduled', 'published', 'archived'] as const;

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requirePermission('article.read');
  const canCreate = await hasPermission('article.create');
  const canPublish = await hasPermission('article.publish');
  const canDelete = await hasPermission('article.delete');

  const { status } = await searchParams;
  const active = STATUSES.find((s) => s === status);

  // Filtered server-side rather than in the browser. The list is cursor-paginated, so
  // filtering the page that happens to be loaded would hide articles that exist and show
  // a count that means nothing.
  const result = await listArticles(active);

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

      {/* Links, not a client-side control: each filter is a real URL an editor can
          bookmark or send to a colleague, and it survives a reload. */}
      <nav className={content.filters} aria-label="Filter by status">
        <Link
          href="/content"
          className={`${content.filter} ${!active ? content.filterActive : ''}`}
        >
          All
        </Link>
        {STATUSES.map((name) => (
          <Link
            key={name}
            href={`/content?status=${name}`}
            className={`${content.filter} ${active === name ? content.filterActive : ''}`}
          >
            {name}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        // "No articles yet" under an active filter is wrong and misleading — there may
        // be plenty, just none in this state. Saying which filter is on lets the editor
        // clear it rather than wonder where everything went.
        <p className={styles.muted}>
          {active ? `No ${active} articles.` : 'No articles yet. Create the first one.'}
        </p>
      ) : (
        <div className={content.tableWrap}>
          <table className={content.table}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Languages</th>
                <th>Updated</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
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
                    <div className={content.actions}>
                      {canPublish && (
                        <StatusButtons
                          id={article.id}
                          status={article.status}
                          publishedAt={article.publishedAt}
                        />
                      )}
                      {canDelete && (
                        <ConfirmDelete
                          id={article.id}
                          name={article.title}
                          note="Supporters stop seeing it at once."
                          action={deleteArticle}
                        />
                      )}
                    </div>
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
