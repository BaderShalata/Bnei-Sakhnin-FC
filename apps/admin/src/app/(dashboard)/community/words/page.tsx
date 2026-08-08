import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import styles from '../../dashboard.module.css';
import content from '../../content/content.module.css';
import { BlockedWordForm, RemoveWordButton } from '../moderation-controls';

type BlockedWord = ApiOk<'/admin/community/words'>[number];

/**
 * The blocked-word list.
 *
 * Two severities, because one list cannot do both jobs: some words should stop a post
 * outright, and some should let it through into a queue a person looks at. Forcing a single
 * behaviour means choosing between over-blocking and under-moderating.
 *
 * Matching is against normalised text — diacritics stripped, Arabic letter variants folded,
 * spacing and repeated letters removed — so the obvious ways round a list do not work. It is
 * not a defence against a determined person; it is what stops the ordinary case reaching a
 * supporter's screen while a moderator is asleep.
 */
export default async function BlockedWordsPage() {
  await requirePermission('community.moderate');

  const words = await apiFetch<BlockedWord[]>('/admin/community/words');

  return (
    <>
      <h1 className={styles.heading}>Blocked words</h1>
      <p className={styles.muted}>
        Every addition is audited — somebody will eventually ask who put an entry on this list.{' '}
        <Link href="/community">← Moderation</Link>
      </p>

      {!words.ok ? (
        <p className={styles.muted}>Could not load: {words.error.message}</p>
      ) : words.data.length === 0 ? (
        <p className={styles.muted}>The list is empty.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Word</th>
              <th>What happens</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {words.data.map((w) => (
              <tr key={w.word}>
                <td>{w.word}</td>
                <td>
                  {w.severity === 'block'
                    ? 'Post is refused'
                    : 'Published, and queued for review'}
                </td>
                <td className={content.actions}>
                  <RemoveWordButton word={w.word} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className={styles.cardTitle} style={{ marginTop: '2rem' }}>
        Add a word
      </h2>
      <BlockedWordForm />
    </>
  );
}
