import { createHash } from 'node:crypto';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { type ClientConfig, Client as PgClient } from 'pg';
import { Client as SshClient } from 'ssh2';

import { loadEnv } from '@/config/env';

/**
 * Time limits the website's server enforces on each read, set as SET LOCAL sets them (for the
 * read's transaction alone), in one round trip.
 *
 * Prisma's timeout gives up on this side only. These end, on the website's server, a statement
 * still running and a transaction that a stalled tunnel left open between statements, so a read
 * never holds the website's tables for long: a website migration waiting for one of them would
 * hold up every page of the website that reads it. lock_timeout gives up a read that would wait
 * behind such a migration. Every read here takes milliseconds.
 */
const READ_LIMITS =
  "SELECT set_config('statement_timeout', '15s', true), " +
  "set_config('lock_timeout', '5s', true), " +
  "set_config('idle_in_transaction_session_timeout', '30s', true)";

/**
 * A read-only connection to the club website's database.
 *
 * The website's PostgreSQL listens only on its own server's loopback, so it is reached through
 * an SSH tunnel to that server (the account is SFTP-only, but may forward a port). The tunnel
 * is opened here, in process, on a free local port: there is no `ssh -L` for anyone to keep
 * running, and a dropped connection is reopened by the next query. The server's key is checked
 * against CLUB_SITE_SSH_HOST_FINGERPRINTS, and no key is accepted when none is pinned, so an
 * impostor gets neither the password nor a query. A connection the tunnel cannot complete
 * (the website's PostgreSQL restarting, say) fails that connection alone, never the API.
 *
 * **Read only, always.** The account can change every table of the live website, and nothing
 * in this API ever should: each query runs inside a READ ONLY transaction, which PostgreSQL
 * itself enforces, and under time limits the website's server enforces too (READ_LIMITS).
 *
 * The connection uses this API's generated Prisma client for raw SQL only; the website's
 * tables are not in this API's schema, and nothing here needs them to be. One more connection,
 * through the same tunnel, waits for the website's notifications (`listen`), which Prisma
 * cannot do.
 */
@Injectable()
export class ClubSiteDatabase implements OnModuleDestroy {
  private readonly logger = new Logger('ClubSiteDatabase');
  private readonly env = loadEnv();

  private client: PrismaClient | undefined;
  /** The database as the client reaches it: through the tunnel's local port when there is one. */
  private reachedAt: URL | undefined;
  private tunnel: { ssh: SshClient; server: Server } | undefined;
  private opening: Promise<PrismaClient> | undefined;

  /** Whether the website's database is configured at all. */
  get enabled(): boolean {
    return this.env.CLUB_SITE_DATABASE_URL !== undefined;
  }

  /**
   * Run queries against the website's database in one read-only transaction.
   *
   * A broken tunnel or connection is dropped, so the next call opens a fresh one.
   */
  async read<T>(work: (db: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    const client = await this.connect();
    try {
      return await client.$transaction(
        async (tx) => {
          // Read only first, before anything else the transaction runs; the limits after it.
          await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
          await tx.$executeRawUnsafe(READ_LIMITS);
          return work(tx);
        },
        { maxWait: 15_000, timeout: 60_000 },
      );
    } catch (error) {
      if (isConnectionFailure(error) || !this.tunnelAlive()) await this.reset();
      throw error;
    }
  }

  /**
   * Wait for the website's notifications on `channel`, through the same tunnel as the queries.
   *
   * `onLost` is called once, when the connection or the tunnel under it goes; the caller
   * decides when to listen again. See openListener.
   */
  async listen(
    channel: string,
    onNotify: (payload: string) => void,
    onLost: (error: Error) => void,
  ): Promise<ClubSiteListener> {
    await this.connect();
    const url = this.reachedAt;
    if (!url) throw new Error('Not connected to the club website');
    return openListener(url, channel, onNotify, onLost);
  }

  async onModuleDestroy(): Promise<void> {
    await this.reset();
  }

  private connect(): Promise<PrismaClient> {
    if (this.client && this.tunnelAlive()) return Promise.resolve(this.client);
    this.opening ??= this.open().finally(() => {
      this.opening = undefined;
    });
    return this.opening;
  }

  private tunnelAlive(): boolean {
    return !this.env.CLUB_SITE_SSH_HOST || this.tunnel !== undefined;
  }

  private async open(): Promise<PrismaClient> {
    await this.reset();
    const configured = this.env.CLUB_SITE_DATABASE_URL;
    if (!configured) throw new Error('CLUB_SITE_DATABASE_URL is not set');

    const url = new URL(configured);
    if (this.env.CLUB_SITE_SSH_HOST) {
      // The URL names the database as the website's server sees it; the tunnel takes its place.
      const port = await this.openTunnel(url.hostname, Number(url.port || 5432));
      url.hostname = '127.0.0.1';
      url.port = String(port);
    }
    const client = new PrismaClient({ datasourceUrl: url.toString() });
    try {
      await client.$connect();
    } catch (error) {
      await client.$disconnect().catch(() => undefined);
      await this.reset();
      throw error;
    }
    this.client = client;
    this.reachedAt = url;
    return client;
  }

  private openTunnel(remoteHost: string, remotePort: number): Promise<number> {
    const env = this.env;
    const host = env.CLUB_SITE_SSH_HOST;
    const username = env.CLUB_SITE_SSH_USER;
    const password = env.CLUB_SITE_SSH_PASSWORD;
    // env.ts refuses a host without the other two; this only narrows the types.
    if (!host || !username || !password) {
      return Promise.reject(
        new Error(
          'CLUB_SITE_SSH_HOST, CLUB_SITE_SSH_USER and CLUB_SITE_SSH_PASSWORD must all be set',
        ),
      );
    }
    const pinned = (env.CLUB_SITE_SSH_HOST_FINGERPRINTS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return new Promise((resolve, reject) => {
      const ssh = new SshClient();
      let settled = false;
      const server = createServer((socket) => {
        // A failure here ends this one connection, which the database driver reports to its
        // caller. Unheard, a socket's 'error' event would end the whole API.
        socket.on('error', () => undefined);
        const notForwarded = (error: unknown): void => {
          this.logger.warn(
            { err: error },
            "The tunnel could not reach the club website's database; that connection is closed",
          );
          socket.destroy();
        };
        try {
          ssh.forwardOut(
            '127.0.0.1',
            socket.remotePort ?? 0,
            remoteHost,
            remotePort,
            (err, stream) => {
              // The website's server refuses while its PostgreSQL is down or restarting, and
              // every connection still opening fails when the SSH connection closes.
              if (err) {
                notForwarded(err);
                return;
              }
              stream.on('error', () => socket.destroy());
              socket.on('error', () => stream.destroy());
              socket.pipe(stream).pipe(socket);
            },
          );
        } catch (error) {
          // Thrown at once when the SSH connection can no longer be written to.
          notForwarded(error);
        }
      });
      server.on('error', (error) => {
        if (!settled) {
          settled = true;
          ssh.end();
          reject(error);
          return;
        }
        // A connection the server could not accept (out of file handles, say); the next may be.
        this.logger.warn(
          { err: error },
          'The tunnel to the club website could not accept a connection',
        );
      });

      ssh.on('ready', () => {
        server.listen(0, '127.0.0.1', () => {
          this.tunnel = { ssh, server };
          settled = true;
          const { port } = server.address() as AddressInfo;
          this.logger.log(`Tunnel to the club website's database open on 127.0.0.1:${port}`);
          resolve(port);
        });
      });
      ssh.on('error', (error) => {
        server.close();
        if (!settled) {
          settled = true;
          reject(error);
        } else {
          this.logger.warn(
            { err: error },
            'Tunnel to the club website lost; reopening on demand',
          );
          void this.reset();
        }
      });
      ssh.on('close', () => {
        if (this.tunnel?.ssh === ssh) void this.reset();
      });

      ssh.connect({
        host,
        port: env.CLUB_SITE_SSH_PORT,
        username,
        password,
        readyTimeout: 20_000,
        keepaliveInterval: 15_000,
        keepaliveCountMax: 3,
        hostVerifier: (key: Buffer) => {
          const seen = `SHA256:${createHash('sha256').update(key).digest('base64').replace(/=+$/, '')}`;
          if (pinned.includes(seen)) return true;
          // Never trusted on first use, in any environment: the password goes to the
          // website's server and to nobody else. env.ts refuses a tunnel without the pins, so
          // none pinned here means a configuration that bypassed it.
          this.logger.error(
            pinned.length === 0
              ? `CLUB_SITE_SSH_HOST_FINGERPRINTS is not set; refusing the website server's key ${seen}`
              : `The website server presented an unknown key ${seen}; refusing it`,
          );
          return false;
        },
      });
    });
  }

  private async reset(): Promise<void> {
    const client = this.client;
    const tunnel = this.tunnel;
    this.client = undefined;
    this.reachedAt = undefined;
    this.tunnel = undefined;
    await client?.$disconnect().catch(() => undefined);
    if (tunnel) {
      tunnel.server.close();
      tunnel.ssh.end();
    }
  }
}

/**
 * How the listening connection connects: to the database in `url` (its other parameters are
 * Prisma's, not PostgreSQL's), with a read-only session that the website's server also bounds
 * in time, as it does the reads (READ_LIMITS). It only ever sends LISTEN and the minute's
 * check, and opens no transaction, so neither limit is near.
 */
export function listenerConfig(url: URL): ClientConfig {
  return {
    host: url.hostname,
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    application_name: 'sakhnin-app-listener',
    options:
      '-c default_transaction_read_only=on -c statement_timeout=10s ' +
      '-c idle_in_transaction_session_timeout=30s',
    connectionTimeoutMillis: 20_000,
    keepAlive: true,
  };
}

/** An open LISTEN connection; see openListener. */
export interface ClubSiteListener {
  close(): Promise<void>;
}

/** How often a listening connection is checked, and how long the check may take. */
const LISTENER_CHECK_MS = 60_000;
const LISTENER_CHECK_TIMEOUT_MS = 10_000;

/**
 * A connection to `url` that LISTENs on `channel` and does nothing else.
 *
 * Read-only like every query this API sends the website: the session starts with
 * default_transaction_read_only on, and LISTEN needs no more. It is checked every minute,
 * since a connection through a tunnel can die without a word; `onLost` is called once, when it
 * closes, fails or stops answering, and never after `close()`. Exported for the tests, which
 * listen on their own database.
 */
export async function openListener(
  url: URL,
  channel: string,
  onNotify: (payload: string) => void,
  onLost: (error: Error) => void,
): Promise<ClubSiteListener> {
  const client = new PgClient(listenerConfig(url));
  let ready = false;
  let closed = false;
  const timers: { check?: NodeJS.Timeout } = {};

  const stop = async (): Promise<void> => {
    closed = true;
    clearInterval(timers.check);
    client.removeAllListeners('notification');
    await client.end().catch(() => undefined);
  };
  const lost = (error: Error): void => {
    // Before LISTEN succeeds, failures reach the caller as the rejected promise instead.
    if (!ready || closed) return;
    void stop();
    onLost(error);
  };

  client.on('error', lost);
  client.on('end', () => lost(new Error('The listening connection closed')));
  client.on('notification', (message) => {
    if (!closed && message.channel === channel) onNotify(message.payload ?? '');
  });

  try {
    await client.connect();
    await client.query(`LISTEN ${client.escapeIdentifier(channel)}`);
  } catch (error) {
    await stop();
    throw error;
  }
  ready = true;

  timers.check = setInterval(() => {
    const timeout = setTimeout(
      () => lost(new Error('The listening connection stopped answering')),
      LISTENER_CHECK_TIMEOUT_MS,
    );
    client.query('SELECT 1').then(
      () => clearTimeout(timeout),
      (error: unknown) => {
        clearTimeout(timeout);
        lost(error instanceof Error ? error : new Error(String(error)));
      },
    );
  }, LISTENER_CHECK_MS);
  timers.check.unref();

  return { close: stop };
}

/** Errors that mean the connection, not the query, is broken. */
function isConnectionFailure(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientRustPanicError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError)
    return error.code.startsWith('P1');
  if (error instanceof Prisma.PrismaClientUnknownRequestError) return true;
  const code = (error as { code?: unknown })?.code;
  return typeof code === 'string' && ['ECONNRESET', 'ECONNREFUSED', 'EPIPE'].includes(code);
}
