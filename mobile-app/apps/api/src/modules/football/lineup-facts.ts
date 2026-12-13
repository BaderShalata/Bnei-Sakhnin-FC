/**
 * What each player in a lineup did in the match — goals, cards, coming on or going off —
 * worked out from the timeline whenever a response is built, never stored: an operator's
 * correction to an event corrects the pitch with it.
 *
 * An event finds its player in the lineup by the live data feed's id when both carry one
 * (every event and lineup row the feed stored, whichever side the player is on), and
 * otherwise by our squad id, which is how an operator's event names a squad player.
 *
 * Which of a substitution's two players went off is settled once, when the feed's event is
 * stored (feed.mapping.ts, mapEvents): `player` went off, `related` came on — the reading the
 * timeline shows, so the pitch and the timeline cannot disagree.
 */

export interface LineupFacts {
  /** The minute the player was replaced, without added time; null if they were not. */
  subOffMinute: number | null;
  /** The minute a substitute came on, without added time; null if they did not. */
  subOnMinute: number | null;
  /** Goals scored, penalties included; own goals and missed penalties are not. */
  goals: number;
  /** Yellow cards shown, 0–2. */
  yellowCards: number;
  /** Sent off: a straight red, or a second yellow. */
  redCard: boolean;
}

export interface FactsEntry {
  playerId: string | null;
  externalRef: string | null;
}

export interface FactsEvent {
  type: string;
  minute: number;
  playerId: string | null;
  relatedPlayerId: string | null;
  playerExternalRef: string | null;
  relatedPlayerExternalRef: string | null;
}

/** The facts for each entry, in the order given. Events must be oldest first. */
export function lineupFacts(
  entries: readonly FactsEntry[],
  events: readonly FactsEvent[],
): LineupFacts[] {
  const byRef = new Map<string, number>();
  const bySquadId = new Map<string, number>();
  entries.forEach((entry, index) => {
    if (entry.externalRef && !byRef.has(entry.externalRef))
      byRef.set(entry.externalRef, index);
    if (entry.playerId && !bySquadId.has(entry.playerId)) bySquadId.set(entry.playerId, index);
  });
  const find = (ref: string | null, squadId: string | null): number | undefined =>
    (ref ? byRef.get(ref) : undefined) ?? (squadId ? bySquadId.get(squadId) : undefined);

  const tally = entries.map(() => ({
    subOffMinute: null as number | null,
    subOnMinute: null as number | null,
    goals: 0,
    yellows: 0,
    sentOff: false,
  }));

  for (const event of events) {
    const at = find(event.playerExternalRef, event.playerId);
    const player = at === undefined ? undefined : tally[at];
    switch (event.type) {
      case 'goal':
      case 'penalty_scored':
        if (player) player.goals += 1;
        break;
      case 'yellow_card':
        if (player) player.yellows += 1;
        break;
      case 'second_yellow':
        if (player) {
          player.yellows += 1;
          player.sentOff = true;
        }
        break;
      case 'red_card':
        if (player) player.sentOff = true;
        break;
      case 'substitution': {
        if (player) player.subOffMinute ??= event.minute;
        const on = find(event.relatedPlayerExternalRef, event.relatedPlayerId);
        if (on !== undefined) tally[on]!.subOnMinute ??= event.minute;
        break;
      }
      default:
        break;
    }
  }

  return tally.map((t) => ({
    subOffMinute: t.subOffMinute,
    subOnMinute: t.subOnMinute,
    goals: t.goals,
    yellowCards: Math.min(t.yellows, 2),
    // Two yellows are a red even when the record says only "yellow" twice, as an operator
    // in a hurry may enter it.
    redCard: t.sentOff || t.yellows >= 2,
  }));
}
