import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import { CreateMotmForm, PollStatusButtons } from './poll-controls';

interface AdminPoll {
  id: string;
  type: string;
  status: string;
  question: string;
  opensAt: string;
  closesAt: string;
  open: boolean;
  totalVotes: number;
  optionCount: number;
}

interface Fixture {
  id: string;
  kickoffAt: string;
  homeTeam: { shortName: string };
  awayTeam: { shortName: string };
}

/**
 * Polls.
 *
 * Until this page existed a poll could only be created by running a seed script on the
 * server, which is not something a media officer can do in the twenty minutes after a final
 * whistle — and twenty minutes after the final whistle is the only time a Man of the Match
 * poll is worth opening.
 */
export default async function PollsPage() {
  await requirePermission('match.manage');

  const [polls, results] = await Promise.all([
    apiFetch<AdminPoll[]>('/admin/polls'),
    // Finished matches, because a Man of the Match poll is about one that has been played.
    apiFetch<Fixture[]>('/football/results?locale=en&limit=10'),
  ]);

  return (
    <>
      <h1 className={styles.heading}>Polls</h1>
      <p className={styles.muted}>
        Man of the Match opens straight away and closes on the clock, not on the status — so a
        poll left open past its closing time still stops taking votes.
      </p>

      <CreateMotmForm fixtures={results.ok ? results.data : []} />

      <h2 className={styles.cardTitle} style={{ marginTop: '2rem' }}>
        Existing polls
      </h2>

      {!polls.ok ? (
        <p className={styles.muted}>Could not load polls: {polls.error.message}</p>
      ) : polls.data.length === 0 ? (
        <p className={styles.muted}>No polls yet.</p>
      ) : (
        <table className={content.table}>
          <thead>
            <tr>
              <th>Question</th>
              <th>Status</th>
              <th>Votes</th>
              <th>Closes</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {polls.data.map((poll) => (
              <tr key={poll.id}>
                <td>{poll.question}</td>
                <td>
                  {/* Two facts, because they can disagree: an editor sets the status and
                      the clock decides whether votes are actually being taken. */}
                  {poll.status}
                  {poll.status === 'open' && !poll.open ? ' (closed by time)' : ''}
                </td>
                <td>
                  {poll.totalVotes} across {poll.optionCount}
                </td>
                <td>{new Date(poll.closesAt).toLocaleString('en-GB')}</td>
                <td>
                  <PollStatusButtons id={poll.id} status={poll.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
