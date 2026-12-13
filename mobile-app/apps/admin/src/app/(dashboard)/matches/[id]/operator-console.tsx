'use client';

import { useState, useTransition } from 'react';
import type { ApiOk } from '@/lib/contract';

import { addMatchEvent, retractMatchEvent, setMatchStatus } from '../actions';
import styles from './operator.module.css';

export type OperatorMatch = ApiOk<'/admin/football/matches/{id}/operator'>;

const SCORING_TYPES = ['goal', 'own_goal', 'penalty_scored'];
const EVENT_TYPES = [
  { value: 'goal', label: 'Goal' },
  { value: 'own_goal', label: 'Own goal' },
  { value: 'penalty_scored', label: 'Penalty scored' },
  { value: 'penalty_missed', label: 'Penalty missed' },
  { value: 'yellow_card', label: 'Yellow card' },
  { value: 'second_yellow', label: 'Second yellow' },
  { value: 'red_card', label: 'Red card' },
  { value: 'substitution', label: 'Substitution' },
  { value: 'var_review', label: 'VAR review' },
];

/**
 * Match-day console.
 *
 * Built for someone standing in a press box under time pressure, so: large targets, the
 * destructive action behind a confirmation, and the score shown as a consequence of the
 * events rather than as a field. There is deliberately no way to type a scoreline — that
 * is what makes a disagreement between the timeline and the score impossible rather than
 * merely unlikely.
 */
export function OperatorConsole({ match }: { match: OperatorMatch }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState({
    home: match.homeScore ?? 0,
    away: match.awayScore ?? 0,
  });
  const [status, setStatus] = useState(match.status);
  const [type, setType] = useState('goal');
  const [minute, setMinute] = useState('');
  const [stoppage, setStoppage] = useState('');
  const [teamId, setTeamId] = useState(match.homeTeam.id);
  const [retracting, setRetracting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  // The API takes the match over from the feed on the first entry recorded here, so the
  // console follows suit the moment one succeeds rather than on the next page load.
  const [liveFeed, setLiveFeed] = useState(match.liveFeed);

  const run = (
    fn: () => Promise<{
      error?: string;
      homeScore?: number;
      awayScore?: number;
    }>,
  ) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      if (liveFeed === 'active') setLiveFeed('paused');
      if (result.homeScore !== undefined && result.awayScore !== undefined) {
        setScore({ home: result.homeScore, away: result.awayScore });
      }
    });
  };

  const needsTeam = SCORING_TYPES.includes(type);

  return (
    <div className={styles.console}>
      <div className={styles.scoreboard}>
        <div className={styles.team}>{match.homeTeam.name}</div>
        <div className={styles.score}>
          {score.home} – {score.away}
        </div>
        <div className={styles.team}>{match.awayTeam.name}</div>
      </div>
      <p className={styles.derived}>
        {liveFeed === 'active'
          ? 'Score from the live data feed'
          : `Derived from ${match.events.filter((e) => !e.retracted).length} live events`}
      </p>

      {liveFeed === 'active' && (
        <p role="note" className={styles.feed}>
          <strong>The live data feed is updating this match</strong> — score, minute, events,
          lineups and statistics. Recording anything below takes the match over: the feed stops
          updating it, and from then on the score is counted from the events here.
        </p>
      )}
      {liveFeed === 'paused' && (
        <p role="note" className={styles.feed}>
          Taken over from the live data feed. It no longer updates this match; the score is
          counted from the events below.
        </p>
      )}

      <div className={styles.statusRow}>
        {['live', 'half_time', 'finished'].map((s) => (
          <button
            key={s}
            type="button"
            disabled={pending || status === s}
            className={status === s ? styles.statusActive : styles.statusButton}
            onClick={() =>
              run(async () => {
                const r = await setMatchStatus(match.id, s);
                if (!r.error) setStatus(s);
                return r;
              })
            }
          >
            {s === 'live' ? 'Kick off' : s === 'half_time' ? 'Half time' : 'Full time'}
          </button>
        ))}
      </div>

      <fieldset className={styles.entry}>
        <legend className={styles.legend}>Record an event</legend>
        <div className={styles.entryRow}>
          <label className={styles.field}>
            <span className={styles.label}>Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={styles.input}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Minute</span>
            <input
              type="number"
              min={0}
              max={130}
              value={minute}
              onChange={(e) => setMinute(e.target.value)}
              className={styles.input}
            />
          </label>

          {/* Separate from the minute rather than parsed out of "45+2". Stoppage time
              is a different quantity from the minute — 45+2 is not 47 — and a free-text
              field that has to be parsed under match-day pressure is a field that will be
              typed wrong. */}
          <label className={styles.field}>
            <span className={styles.label}>Stoppage (optional)</span>
            <input
              type="number"
              min={1}
              max={15}
              value={stoppage}
              onChange={(e) => setStoppage(e.target.value)}
              className={styles.input}
            />
            <span className={styles.hint}>For 45+2, enter minute 45 and stoppage 2.</span>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Team{needsTeam ? '' : ' (optional)'}</span>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className={styles.input}
            >
              <option value={match.homeTeam.id}>{match.homeTeam.name}</option>
              <option value={match.awayTeam.id}>{match.awayTeam.name}</option>
            </select>
          </label>
        </div>

        {type === 'own_goal' && (
          // Said out loud, because an operator entering an own goal under pressure will
          // otherwise wonder why the wrong side's number went up.
          <p className={styles.hint}>
            An own goal is credited to the opposing team. Select the team whose player put it
            in their own net.
          </p>
        )}

        <button
          type="button"
          className={styles.primaryButton}
          disabled={pending || minute === ''}
          onClick={() =>
            run(async () => {
              const r = await addMatchEvent(match.id, {
                type,
                minute: Number(minute),
                ...(stoppage ? { stoppageMinute: Number(stoppage) } : {}),
                ...(needsTeam || teamId ? { teamId } : {}),
              });
              if (!r.error) {
                setMinute('');
                setStoppage('');
              }
              return r;
            })
          }
        >
          {pending ? 'Recording…' : 'Record'}
        </button>
      </fieldset>

      <p role="alert" aria-live="polite" className={styles.error}>
        {error ?? ''}
      </p>

      <h2 className={styles.legend}>Events</h2>
      <ul className={styles.events}>
        {match.events.length === 0 && <li className={styles.hint}>Nothing recorded yet.</li>}
        {match.events.map((event) => (
          <li key={event.id} className={event.retracted ? styles.retracted : styles.event}>
            <span className={styles.minute}>
              {event.stoppageMinute
                ? `${event.minute}+${event.stoppageMinute}'`
                : `${event.minute}'`}
            </span>
            <span className={styles.type}>{event.type.replace('_', ' ')}</span>
            {event.retracted ? (
              <span className={styles.retractedNote}>retracted — {event.retractedReason}</span>
            ) : retracting === event.id ? (
              <span className={styles.retractRow}>
                <input
                  className={styles.input}
                  placeholder="Why is this being retracted?"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.dangerButton}
                  disabled={pending || reason.trim().length < 3}
                  onClick={() =>
                    run(async () => {
                      const r = await retractMatchEvent(match.id, event.id, reason);
                      if (!r.error) {
                        setRetracting(null);
                        setReason('');
                      }
                      return r;
                    })
                  }
                >
                  Confirm
                </button>
                <button
                  type="button"
                  className={styles.statusButton}
                  onClick={() => {
                    setRetracting(null);
                    setReason('');
                  }}
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                className={styles.statusButton}
                onClick={() => setRetracting(event.id)}
              >
                Retract
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
