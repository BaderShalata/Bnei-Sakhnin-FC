import { describe, expect, it } from 'vitest';

import { lineupFacts, type FactsEntry, type FactsEvent } from './lineup-facts';

/**
 * What the pitch shows by each player — a ball per goal, a card, the minute they came on or
 * went off — worked out from the timeline: by the feed's player ids for the feed's events,
 * by our squad ids for the ones an operator recorded.
 */

const ref = (id: number) => `api-football:${id}`;

function event(
  type: string,
  minute: number,
  player: { ref?: number; squad?: string } = {},
  related: { ref?: number; squad?: string } = {},
): FactsEvent {
  return {
    type,
    minute,
    playerId: player.squad ?? null,
    relatedPlayerId: related.squad ?? null,
    playerExternalRef: player.ref ? ref(player.ref) : null,
    relatedPlayerExternalRef: related.ref ? ref(related.ref) : null,
  };
}

describe('lineupFacts', () => {
  it("credits the feed's events by the provider's player id, on either side", () => {
    const entries: FactsEntry[] = [
      // A squad member the feed linked: both ids.
      { playerId: 'salman', externalRef: ref(101) },
      // The opposition: only the feed's id.
      { playerId: null, externalRef: ref(202) },
      { playerId: null, externalRef: ref(203) },
      { playerId: null, externalRef: ref(204) },
    ];
    const facts = lineupFacts(entries, [
      event('goal', 5, { ref: 101, squad: 'salman' }),
      // `player` went off, `related` came on, as the importer stored it.
      event('substitution', 17, { ref: 202 }, { ref: 204 }),
      event('yellow_card', 22, { ref: 203 }),
      event('penalty_scored', 78, { ref: 101, squad: 'salman' }),
    ]);

    expect(facts[0]).toEqual({
      subOffMinute: null,
      subOnMinute: null,
      goals: 2,
      yellowCards: 0,
      redCard: false,
    });
    expect(facts[1]).toMatchObject({ subOffMinute: 17, subOnMinute: null });
    expect(facts[2]).toMatchObject({ yellowCards: 1, redCard: false, goals: 0 });
    expect(facts[3]).toMatchObject({ subOnMinute: 17, subOffMinute: null });
  });

  it("credits an operator's events by squad id", () => {
    const entries: FactsEntry[] = [
      { playerId: 'p-9', externalRef: null },
      { playerId: 'p-14', externalRef: null },
      { playerId: 'p-20', externalRef: null },
    ];
    const facts = lineupFacts(entries, [
      event('goal', 30, { squad: 'p-9' }),
      event('substitution', 60, { squad: 'p-9' }, { squad: 'p-20' }),
      event('red_card', 70, { squad: 'p-14' }),
    ]);
    expect(facts[0]).toMatchObject({ goals: 1, subOffMinute: 60 });
    expect(facts[1]).toMatchObject({ redCard: true, yellowCards: 0 });
    expect(facts[2]).toMatchObject({ subOnMinute: 60 });
  });

  it('counts neither own goals nor missed penalties as goals', () => {
    const facts = lineupFacts(
      [{ playerId: null, externalRef: ref(7) }],
      [event('own_goal', 12, { ref: 7 }), event('penalty_missed', 50, { ref: 7 })],
    );
    expect(facts[0]!.goals).toBe(0);
  });

  it('reads a second yellow as a red, however it was recorded', () => {
    const entries: FactsEntry[] = [
      { playerId: null, externalRef: ref(1) },
      { playerId: 'p-2', externalRef: null },
      { playerId: null, externalRef: ref(3) },
    ];
    const facts = lineupFacts(entries, [
      // The feed's way: a yellow, then a second yellow.
      event('yellow_card', 20, { ref: 1 }),
      event('second_yellow', 66, { ref: 1 }),
      // An operator in a hurry: two yellows and nothing else.
      event('yellow_card', 10, { squad: 'p-2' }),
      event('yellow_card', 80, { squad: 'p-2' }),
      // A yellow, then a straight red.
      event('yellow_card', 30, { ref: 3 }),
      event('red_card', 85, { ref: 3 }),
    ]);
    expect(facts[0]).toMatchObject({ yellowCards: 2, redCard: true });
    expect(facts[1]).toMatchObject({ yellowCards: 2, redCard: true });
    expect(facts[2]).toMatchObject({ yellowCards: 1, redCard: true });
  });

  it('never shows more than two yellows', () => {
    const facts = lineupFacts(
      [{ playerId: null, externalRef: ref(1) }],
      [1, 2, 3].map((minute) => event('yellow_card', minute, { ref: 1 })),
    );
    expect(facts[0]!.yellowCards).toBe(2);
  });

  it('keeps a substitute who came on and went off again', () => {
    const facts = lineupFacts(
      [
        { playerId: null, externalRef: ref(1) },
        { playerId: null, externalRef: ref(2) },
        { playerId: null, externalRef: ref(3) },
      ],
      [
        event('substitution', 46, { ref: 1 }, { ref: 2 }),
        event('substitution', 88, { ref: 2 }, { ref: 3 }),
      ],
    );
    expect(facts[1]).toMatchObject({ subOnMinute: 46, subOffMinute: 88 });
  });

  it('leaves alone players an event cannot name, and events that name no one in the lineup', () => {
    const facts = lineupFacts(
      [
        // An operator's opposition row: a name only.
        { playerId: null, externalRef: null },
        { playerId: null, externalRef: ref(5) },
      ],
      [
        event('goal', 9, {}),
        event('goal', 10, { ref: 999 }),
        event('yellow_card', 11, { squad: 'someone-else' }),
        event('var_review', 12, { ref: 5 }),
      ],
    );
    for (const f of facts) {
      expect(f).toEqual({
        subOffMinute: null,
        subOnMinute: null,
        goals: 0,
        yellowCards: 0,
        redCard: false,
      });
    }
  });
});
