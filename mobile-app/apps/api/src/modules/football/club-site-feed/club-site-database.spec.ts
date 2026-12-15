import { createHash, randomBytes } from 'node:crypto';
import { connect } from 'node:net';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { ClubSiteDatabase, listenerConfig } from './club-site-database';

/** The settings loadEnv gives the database: each test sets its own. */
const config = vi.hoisted(() => ({ env: {} }));
vi.mock('@/config/env', () => ({ loadEnv: () => config.env }));

type ForwardCallback = (err?: Error, stream?: unknown) => void;

/** The SSH connection the tunnel opens, behaving as each test has it. */
const ssh = vi.hoisted(() => ({
  ready: true,
  forwardOut: undefined as ((callback: ForwardCallback) => void) | undefined,
  clients: [] as {
    options: Record<string, unknown>;
    emit: (event: string, ...args: unknown[]) => boolean;
  }[],
}));
vi.mock('ssh2', async () => {
  const { EventEmitter } = await import('node:events');
  class Client extends EventEmitter {
    options: Record<string, unknown> = {};
    constructor() {
      super();
      ssh.clients.push(this);
    }
    connect(options: Record<string, unknown>): this {
      this.options = options;
      if (ssh.ready) setImmediate(() => this.emit('ready'));
      return this;
    }
    forwardOut(
      _srcIP: string,
      _srcPort: number,
      _dstIP: string,
      _dstPort: number,
      callback: ForwardCallback,
    ): this {
      ssh.forwardOut?.(callback);
      return this;
    }
    end(): this {
      setImmediate(() => this.emit('close'));
      return this;
    }
  }
  return { Client };
});

/** What each read's transaction ran, in order. */
const transactions = vi.hoisted(() => ({ statements: [] as string[] }));
vi.mock('@prisma/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@prisma/client')>();
  const tx = {
    $executeRawUnsafe: (sql: string) => {
      transactions.statements.push(sql);
      return Promise.resolve(0);
    },
    $queryRawUnsafe: (sql: string) => {
      transactions.statements.push(sql);
      return Promise.resolve([]);
    },
  };
  class PrismaClient {
    $connect = () => Promise.resolve();
    $disconnect = () => Promise.resolve();
    $transaction = <T>(work: (db: typeof tx) => Promise<T>) => work(tx);
  }
  return { ...actual, PrismaClient };
});

const fingerprint = (key: Buffer) =>
  `SHA256:${createHash('sha256').update(key).digest('base64').replace(/=+$/, '')}`;
const SERVER_KEY = randomBytes(51);

const TUNNEL = {
  CLUB_SITE_DATABASE_URL: 'postgresql://reader:secret@127.0.0.1:5432/sakhninfc',
  CLUB_SITE_SSH_HOST: 'site.example',
  CLUB_SITE_SSH_PORT: 22,
  CLUB_SITE_SSH_USER: 'reader',
  CLUB_SITE_SSH_PASSWORD: 'secret',
  CLUB_SITE_SSH_HOST_FINGERPRINTS: fingerprint(SERVER_KEY),
};

/**
 * Connects to the tunnel as the database driver does, and tells whether the tunnel closed the
 * connection (rather than leaving it hanging).
 */
function closedByTunnel(port: number, ms = 2_000): Promise<boolean> {
  return new Promise((resolve) => {
    const client = connect(port, '127.0.0.1');
    client.on('error', () => undefined);
    const timer = setTimeout(() => {
      resolve(false);
      client.destroy();
    }, ms);
    client.on('close', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

describe('ClubSiteDatabase', () => {
  let uncaught: unknown[];
  const onUncaught = (error: unknown) => uncaught.push(error);
  let warn: MockInstance;
  let error: MockInstance;

  beforeEach(() => {
    config.env = TUNNEL;
    ssh.ready = true;
    ssh.forwardOut = undefined;
    ssh.clients.length = 0;
    transactions.statements.length = 0;
    uncaught = [];
    process.on('uncaughtException', onUncaught);
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    process.off('uncaughtException', onUncaught);
    vi.restoreAllMocks();
  });

  describe('the tunnel', () => {
    it("closes a connection the website's server will not forward, and the API carries on", async () => {
      // What sshd answers while the website's PostgreSQL is down or restarting.
      ssh.forwardOut = (callback) =>
        setImmediate(() =>
          callback(new Error('(SSH) Channel open failure: Connection refused')),
        );
      const db = new ClubSiteDatabase();
      const port = await db['openTunnel']('127.0.0.1', 5432);

      expect(await closedByTunnel(port)).toBe(true);
      // The tunnel is still there for the next try.
      expect(await closedByTunnel(port)).toBe(true);
      await new Promise((resolve) => setImmediate(resolve));

      expect(uncaught).toEqual([]);
      expect(warn).toHaveBeenCalledWith(
        {
          err: expect.objectContaining({
            message: expect.stringMatching(/Connection refused/),
          }),
        },
        expect.stringMatching(/could not reach the club website's database/),
      );
      await db.onModuleDestroy();
    });

    it('closes a connection when the SSH connection can no longer forward one', async () => {
      // ssh2 throws at once when its connection can no longer be written to.
      ssh.forwardOut = () => {
        throw new Error('Not connected');
      };
      const db = new ClubSiteDatabase();
      const port = await db['openTunnel']('127.0.0.1', 5432);

      expect(await closedByTunnel(port)).toBe(true);
      await new Promise((resolve) => setImmediate(resolve));

      expect(uncaught).toEqual([]);
      await db.onModuleDestroy();
    });

    it('logs a connection it could not accept, rather than ending the API', async () => {
      const db = new ClubSiteDatabase();
      await db['openTunnel']('127.0.0.1', 5432);

      const failure = Object.assign(new Error('accept EMFILE'), { code: 'EMFILE' });
      expect(() => db['tunnel']!.server.emit('error', failure)).not.toThrow();
      expect(warn).toHaveBeenCalledWith(
        { err: failure },
        expect.stringMatching(/could not accept a connection/),
      );
      await db.onModuleDestroy();
    });

    it("accepts only the website server's pinned key", async () => {
      ssh.ready = false;
      const db = new ClubSiteDatabase();
      const opening = db['openTunnel']('127.0.0.1', 5432);
      const verify = ssh.clients[0]!.options.hostVerifier as (key: Buffer) => boolean;

      expect(verify(SERVER_KEY)).toBe(true);
      expect(verify(randomBytes(51))).toBe(false);
      expect(error).toHaveBeenCalledWith(
        expect.stringMatching(/unknown key SHA256:.*refusing/),
      );

      ssh.clients[0]!.emit('error', new Error('Host denied (verification failed)'));
      await expect(opening).rejects.toThrow(/Host denied/);
    });

    it('accepts no key at all when none is pinned, in any environment', async () => {
      // env.ts refuses this configuration; the tunnel refuses it too, rather than trusting
      // whichever server answers with the website's password.
      config.env = { ...TUNNEL, CLUB_SITE_SSH_HOST_FINGERPRINTS: undefined };
      ssh.ready = false;
      const db = new ClubSiteDatabase();
      const opening = db['openTunnel']('127.0.0.1', 5432);
      const verify = ssh.clients[0]!.options.hostVerifier as (key: Buffer) => boolean;

      expect(verify(SERVER_KEY)).toBe(false);
      expect(error).toHaveBeenCalledWith(
        expect.stringMatching(/CLUB_SITE_SSH_HOST_FINGERPRINTS is not set; refusing/),
      );

      ssh.clients[0]!.emit('error', new Error('Host denied (verification failed)'));
      await expect(opening).rejects.toThrow(/Host denied/);
    });
  });

  describe('reading', () => {
    it("reads in a READ ONLY transaction first, then under the website server's own time limits", async () => {
      config.env = {
        CLUB_SITE_DATABASE_URL: 'postgresql://reader:secret@db.example:5432/sakhninfc',
      };
      const db = new ClubSiteDatabase();

      await db.read((tx) => tx.$queryRawUnsafe('SELECT 1'));

      const [first, limits, ...work] = transactions.statements;
      expect(first).toBe('SET TRANSACTION READ ONLY');
      expect(limits).toMatch(/^SELECT /);
      expect(limits).toMatch(/set_config\('statement_timeout', '15s', true\)/);
      expect(limits).toMatch(/set_config\('lock_timeout', '5s', true\)/);
      expect(limits).toMatch(
        /set_config\('idle_in_transaction_session_timeout', '30s', true\)/,
      );
      expect(work).toEqual(['SELECT 1']);
      await db.onModuleDestroy();
    });

    it('listens on a read-only session that the server bounds in time too', () => {
      const options = listenerConfig(new URL('postgresql://u:p@127.0.0.1:6543/site')).options;
      expect(options).toMatch(/-c default_transaction_read_only=on/);
      expect(options).toMatch(/-c statement_timeout=10s/);
      expect(options).toMatch(/-c idle_in_transaction_session_timeout=30s/);
    });
  });
});
