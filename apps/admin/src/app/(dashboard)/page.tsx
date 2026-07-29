import Link from 'next/link';

import { requireUser, hasPermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { listArticles, type ArticleListItem } from '@/lib/content';
import styles from './dashboard.module.css';
import overview from './overview.module.css';

const LOCALES = ['ar', 'he', 'en'] as const;

interface WorkHealth {
  status: 'ok' | 'behind';
  overdueScheduledArticles: number;
  stuckOutboxMessages: number;
  failedOutboxMessages: number;
}

/**
 * Overview.
 *
 * Every number here is derived from data that exists — none is invented, and there are no
 * placeholder charts. Fabricated metrics on a dashboard are worse than an empty one,
 * because somebody eventually believes them.
 *
 * It answers three questions an editor or an operator actually has when they open the
 * admin: what is going out and when, what is unfinished, and is anything stuck.
 */
export default async function OverviewPage() {
  // Its own check. A layout cannot gate a page, because layouts do not re-render on
  // client navigation.
  const user = await requireUser();
  const canReadArticles = await hasPermission('article.read');

  const [articles, work] = await Promise.all([
    canReadArticles ? listArticles() : Promise.resolve(null),
    // Everyone signed in sees this. A stalled relay is not sensitive, and the person who
    // happens to be looking is the one who can raise it.
    apiFetch<WorkHealth>('/health/work'),
  ]);

  const items: ArticleListItem[] = articles?.ok ? articles.data.items : [];

  const scheduled = items
    .filter((a) => a.status === 'scheduled' && a.publishedAt)
    .sort((a, b) => (a.publishedAt! < b.publishedAt! ? -1 : 1));

  const drafts = items.filter((a) => a.status === 'draft');

  // Published articles missing a language. Nothing else in the admin surfaces this, so a
  // gap sits there until a supporter meets it as "not available in your language".
  const untranslated = items.filter(
    (a) => a.status === 'published' && LOCALES.some((l) => !a.locales.includes(l)),
  );

  return (
    <>
      <h1 className={styles.heading}>Overview</h1>
      <p className={styles.muted}>
        Signed in with {user.permissions.length} permission
        {user.permissions.length === 1 ? '' : 's'}.
      </p>

      {work.ok && work.data.status === 'behind' && (
        // Shown to whoever is looking, because the failure mode of both counts is silence:
        // an article whose moment passed, or an email that is owed, raises no error.
        <div className={overview.alert} role="alert">
          <strong>Background work is behind.</strong>{' '}
          {work.data.overdueScheduledArticles > 0 && (
            <>
              {work.data.overdueScheduledArticles} scheduled article
              {work.data.overdueScheduledArticles === 1
                ? ' is past its publish time.'
                : 's are past their publish time.'}{' '}
            </>
          )}
          {work.data.stuckOutboxMessages > 0 && (
            <>
              {work.data.stuckOutboxMessages} email
              {work.data.stuckOutboxMessages === 1
                ? ' is still waiting to send.'
                : 's are still waiting to send.'}{' '}
            </>
          )}
          {/* Deliberately different words. "Waiting to send" is late; this one is over —
              the relay has given up and will never try again, so it needs a person. Without
              this clause the banner could appear saying only "Background work is behind",
              with both counts above at zero and no explanation, in the one case that
              actually needs acting on. */}
          {work.data.failedOutboxMessages > 0 && (
            <>
              {work.data.failedOutboxMessages} email
              {work.data.failedOutboxMessages === 1
                ? ' was given up on and will not be retried.'
                : 's were given up on and will not be retried.'}
            </>
          )}
        </div>
      )}

      {canReadArticles && (
        <div className={styles.grid}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Scheduled</h2>
            <p className={styles.cardValue}>{scheduled.length}</p>
            <p className={styles.muted}>
              {scheduled[0]?.publishedAt
                ? `Next: ${new Date(scheduled[0].publishedAt).toLocaleString('en-GB', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}`
                : 'Nothing waiting to go out.'}
            </p>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Drafts</h2>
            <p className={styles.cardValue}>{drafts.length}</p>
            <p className={styles.muted}>Written, not published.</p>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Missing a language</h2>
            <p className={styles.cardValue}>{untranslated.length}</p>
            <p className={styles.muted}>Published without all three translations.</p>
          </section>
        </div>
      )}

      {scheduled.length > 0 && (
        <>
          <h2 className={overview.sectionTitle}>Going out next</h2>
          <ul className={overview.list}>
            {scheduled.slice(0, 5).map((article) => (
              <li key={article.id}>
                <Link href={`/content/${article.id}`} className={overview.link}>
                  {article.title}
                </Link>
                <span className={overview.when}>
                  {new Date(article.publishedAt!).toLocaleString('en-GB', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {untranslated.length > 0 && (
        <>
          <h2 className={overview.sectionTitle}>Published, missing a translation</h2>
          <ul className={overview.list}>
            {untranslated.slice(0, 5).map((article) => (
              <li key={article.id}>
                <Link href={`/content/${article.id}`} className={overview.link}>
                  {article.title}
                </Link>
                <span className={overview.when}>
                  missing{' '}
                  {LOCALES.filter((l) => !article.locales.includes(l))
                    .map((l) => l.toUpperCase())
                    .join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {canReadArticles && !articles?.ok && (
        <p className={styles.muted}>
          Content could not be loaded, so the counts above are not shown. The rest of the admin
          is unaffected.
        </p>
      )}

      <h2 className={overview.sectionTitle}>Your permissions</h2>
      <div className={styles.permissions}>
        {user.permissions.length === 0 ? (
          <p className={styles.muted}>
            This account holds no administrative permissions. Ask a super administrator to
            grant a role.
          </p>
        ) : (
          user.permissions.map((permission) => (
            <span key={permission} className={styles.chip}>
              {permission}
            </span>
          ))
        )}
      </div>
    </>
  );
}
