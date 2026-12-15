import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ClubSiteDatabase, ClubSiteListener } from './club-site-database';
import {
  CLUB_SITE_CHANNEL,
  ClubSiteSignals,
  type ClubSiteTopic,
  topicsOf,
} from './club-site-signals';

describe('topicsOf', () => {
  it('reads highlights on their own', () => {
    expect(topicsOf('highlights')).toEqual(['highlights']);
  });

  it("reads the news when the website's editors save a story", () => {
    expect(topicsOf('posts')).toEqual(['news']);
    expect(topicsOf(' posts\n')).toEqual(['news']);
  });

  it("reads the squad when the website's sync or its admin changes a player", () => {
    expect(topicsOf('players')).toEqual(['players']);
  });

  it("reads the squad as well as the matches when the website's sync updates the statistics", () => {
    // The players' appearances, goals and assists are counted from the same match figures.
    expect(topicsOf('stats')).toEqual(['matches', 'players']);
  });

  it("reads the matches for every other change, including one this API doesn't know yet", () => {
    for (const payload of [
      'rounds',
      'standings',
      'teams',
      'admin-match',
      '',
      'something-new',
    ]) {
      expect(topicsOf(payload)).toEqual(['matches']);
    }
  });
});

/** A website database whose LISTEN connection the test controls. */
function fakeSite() {
  let notify: ((payload: string) => void) | undefined;
  let lose: ((error: Error) => void) | undefined;
  const closed = vi.fn(() => Promise.resolve());
  const listen = vi.fn(
    (
      _channel: string,
      onNotify: (payload: string) => void,
      onLost: (error: Error) => void,
    ): Promise<ClubSiteListener> => {
      notify = onNotify;
      lose = onLost;
      return Promise.resolve({ close: closed });
    },
  );
  return {
    site: { listen } as unknown as ClubSiteDatabase,
    listen,
    closed,
    notify: (payload: string) => notify?.(payload),
    lose: () => lose?.(new Error('tunnel dropped')),
  };
}

/** Lets the promise chain inside the service run. */
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('ClubSiteSignals', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("listens on the website's channel, and reads everything once it does", async () => {
    const fake = fakeSite();
    const heard: ClubSiteTopic[] = [];
    const signals = new ClubSiteSignals(fake.site);

    signals.start((topic) => heard.push(topic));
    await settle();

    expect(fake.listen).toHaveBeenCalledWith(
      CLUB_SITE_CHANNEL,
      expect.any(Function),
      expect.any(Function),
    );
    expect(heard).toEqual(['matches', 'highlights', 'news', 'players']);
    await signals.stop();
  });

  it('passes each signal on by topic', async () => {
    const fake = fakeSite();
    const heard: ClubSiteTopic[] = [];
    const signals = new ClubSiteSignals(fake.site);
    signals.start((topic) => heard.push(topic));
    await settle();
    heard.length = 0;

    fake.notify('rounds');
    fake.notify('highlights');
    fake.notify('posts');
    fake.notify('players');
    fake.notify('stats');

    expect(heard).toEqual(['matches', 'highlights', 'news', 'players', 'matches', 'players']);
    await signals.stop();
  });

  it('counts as heard only once the website has actually signalled', async () => {
    const fake = fakeSite();
    const signals = new ClubSiteSignals(fake.site);
    signals.start(() => undefined);
    await settle();

    // Connected, but a website without the notifications never says anything.
    expect(signals.heardWithin(60_000)).toBe(false);

    fake.notify('rounds');
    expect(signals.heardWithin(60_000)).toBe(true);
    expect(signals.heardWithin(60_000, Date.now() + 60_001)).toBe(false);
    await signals.stop();
  });

  it('listens again after a growing delay, and reads everything again when it does', async () => {
    const fake = fakeSite();
    const heard: ClubSiteTopic[] = [];
    const signals = new ClubSiteSignals(fake.site);
    signals.start((topic) => heard.push(topic));
    await settle();
    fake.notify('stats');
    heard.length = 0;

    fake.lose();
    // Not heard while the connection is down, however recent the last signal.
    expect(signals.heardWithin(60_000)).toBe(false);

    await vi.advanceTimersByTimeAsync(1_999);
    expect(fake.listen).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.listen).toHaveBeenCalledTimes(2);
    expect(heard).toEqual(['matches', 'highlights', 'news', 'players']);
    await signals.stop();
  });

  it('waits longer after each failed attempt', async () => {
    const fake = fakeSite();
    fake.listen.mockRejectedValue(new Error('no route to host'));
    const signals = new ClubSiteSignals(fake.site);
    signals.start(() => undefined);
    await settle();
    expect(fake.listen).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2_000);
    expect(fake.listen).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(fake.listen).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.listen).toHaveBeenCalledTimes(3);
    await signals.stop();
  });

  it('closes the connection and stays closed once stopped', async () => {
    const fake = fakeSite();
    const signals = new ClubSiteSignals(fake.site);
    signals.start(() => undefined);
    await settle();

    await signals.stop();
    fake.lose();
    await vi.advanceTimersByTimeAsync(120_000);

    expect(fake.closed).toHaveBeenCalledTimes(1);
    expect(fake.listen).toHaveBeenCalledTimes(1);
  });
});
