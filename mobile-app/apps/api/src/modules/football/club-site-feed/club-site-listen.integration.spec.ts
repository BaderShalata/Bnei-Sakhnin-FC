import { afterAll, describe, expect, it, vi } from 'vitest';
import { Client } from 'pg';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { listenerConfig, openListener } from './club-site-database';
import { CLUB_SITE_CHANNEL } from './club-site-signals';

/**
 * The connection that hears the website's notifications, against a real PostgreSQL.
 *
 * The website NOTIFYs from its own connection and this LISTENs on another; here both are on
 * the test database, which is all the website's side does too (src/custom_services/appSignal.ts
 * in the website's code).
 */
const url = new URL(process.env.DATABASE_URL ?? '');

/** Waits for `done` to hold, polling; the notification arrives on another connection. */
async function until(done: () => boolean, ms = 5_000): Promise<void> {
  const deadline = Date.now() + ms;
  while (!done()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

const notify = async (channel: string, payload: string) => {
  await prisma.$executeRaw`SELECT pg_notify(${channel}, ${payload})`;
};

describe('openListener', () => {
  afterAll(async () => {
    await closeDatabase();
  });

  it("hears what is notified on the website's channel, and nothing else", async () => {
    const heard: string[] = [];
    const listener = await openListener(url, CLUB_SITE_CHANNEL, (p) => heard.push(p), vi.fn());
    try {
      await notify('some_other_channel', 'rounds');
      await notify(CLUB_SITE_CHANNEL, 'stats');
      await until(() => heard.length > 0);
      // Give the other channel's notification time to arrive, had it been going to.
      await new Promise((resolve) => setTimeout(resolve, 200));

      expect(heard).toEqual(['stats']);
    } finally {
      await listener.close();
    }
  });

  it('hears nothing once closed, and does not report the close as a loss', async () => {
    const heard: string[] = [];
    const lost = vi.fn();
    const listener = await openListener(url, CLUB_SITE_CHANNEL, (p) => heard.push(p), lost);

    await listener.close();
    await notify(CLUB_SITE_CHANNEL, 'stats');
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(heard).toEqual([]);
    expect(lost).not.toHaveBeenCalled();
  });

  it('reports once a connection the server ends, so it can be opened again', async () => {
    const lost = vi.fn();
    const listener = await openListener(url, CLUB_SITE_CHANNEL, vi.fn(), lost);
    try {
      // What a restart of the website's database, or a dropped tunnel, looks like from here.
      await prisma.$queryRaw`
        SELECT pg_terminate_backend(pid)::text FROM pg_stat_activity
        WHERE application_name = 'sakhnin-app-listener' AND datname = current_database()`;
      await until(() => lost.mock.calls.length > 0);
      await new Promise((resolve) => setTimeout(resolve, 200));

      expect(lost).toHaveBeenCalledTimes(1);
    } finally {
      await listener.close();
    }
  });

  it('connects read-only, as every connection to the website does', async () => {
    // The listener's own settings, on a client the test can query.
    const client = new Client(listenerConfig(url));
    await client.connect();
    try {
      const shown = await client.query<{ transaction_read_only: string }>(
        'SHOW transaction_read_only',
      );
      expect(shown.rows[0]?.transaction_read_only).toBe('on');
      // PostgreSQL refuses a write before looking for rows: this changes nothing either way.
      await expect(
        client.query('UPDATE matches SET minute = minute WHERE false'),
      ).rejects.toThrow(/read-only transaction/);
    } finally {
      await client.end();
    }
  });
});
