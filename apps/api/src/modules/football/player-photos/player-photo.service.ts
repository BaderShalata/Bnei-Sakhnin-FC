import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { StorageService } from '../../media/storage.service';
import { CREST_IMAGE_TYPES, sniffCrestType } from '../crests/crest';
import { feedId, feedRef } from '../feed/feed.mapping';
import {
  PLAYER_PHOTO_MAX_BYTES,
  isKnownPlaceholder,
  isPhotoVersion,
  isProviderPlayerId,
  playerPhotoSource,
  playerPhotoStorageKey,
} from './player-photo';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** A photo the backend will not keep: unavailable, too large, or not an image. */
export class PlayerPhotoRejectedError extends Error {
  constructor(reason: string) {
    super(`Player photo not hosted: ${reason}`);
    this.name = 'PlayerPhotoRejectedError';
  }
}

export interface HostedPlayerPhoto {
  version: string;
  body: Buffer;
  contentType: string;
}

export interface PlayerPhotoPass {
  /** Photos the club now holds a copy of. */
  hosted: number;
  /** Players the provider has no photo of: its silhouette, or nothing at all. */
  none: number;
  /** Downloads that failed; tried again later. */
  failed: number;
}

/**
 * The club's own copies of player photos: fetched once by the backend, served by this API.
 *
 * See player-photo.ts for why. Downloading is the feed's business — the importer hands over
 * each lineup it stores (`hostSoon`) and the scheduler sweeps up what is left (`hostPending`);
 * serving is the public endpoint's (`read`).
 *
 * One download at a time, with a pause between them: a lineup is forty photos, and the image
 * host is the provider's, not the club's.
 */
@Injectable()
export class PlayerPhotoService {
  private readonly logger = new Logger(PlayerPhotoService.name);

  private static readonly TIMEOUT_MS = 10_000;
  private static readonly PAUSE_MS = 150;
  /** Two squads, starters and bench, with room to spare. */
  static readonly PASS_CAP = 60;
  /** How long one run may download for before leaving the rest to the next. */
  static readonly RUN_BUDGET_MS = 45_000;
  /** A player the provider had no photo of is asked about again after this. */
  static readonly RECHECK_NONE_MS = 30 * DAY;
  /** A download that failed is not tried again before this. */
  private static readonly RETRY_FAILED_MS = 15 * MINUTE;
  /** Two matchdays of lineups; a photo is tens of kilobytes. */
  private static readonly CACHE_ENTRIES = 200;

  /** Keyed by storage key, which carries the image's hash, so an entry is never stale. */
  private readonly cache = new Map<string, { body: Buffer; contentType: string }>();
  /** Provider ids whose download failed recently, and when they may be tried again. */
  private readonly cooldown = new Map<number, number>();
  /** The runs, one after another: two lineups stored at once must not fetch a photo twice. */
  private queue: Promise<void> = Promise.resolve();
  private running = 0;

  /** Between downloads. Settable so a test need not wait out forty pauses. */
  pauseMs = PlayerPhotoService.PAUSE_MS;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Whether a run is under way or waiting: the scheduler's sweep stands aside meanwhile. */
  get busy(): boolean {
    return this.running > 0;
  }

  /**
   * Host the photos of the players in a lineup the importer just stored, without holding up
   * the import: the run happens after it, in the background, after any run before it.
   */
  hostSoon(providerIds: readonly (number | null | undefined)[]): void {
    const ids = [...new Set(providerIds.filter(isProviderPlayerId))];
    if (ids.length === 0) return;
    this.running += 1;
    this.queue = this.queue
      .then(() => this.hostMissing(ids, Date.now() + PlayerPhotoService.RUN_BUDGET_MS))
      .then(
        (result) => {
          if (result.hosted || result.failed) {
            this.logger.log(result, "Lineup photos copied to the club's own storage");
          }
        },
        (error: unknown) => {
          this.logger.warn({ err: error }, 'Hosting lineup photos failed; will retry');
        },
      )
      .finally(() => {
        this.running -= 1;
      });
  }

  /** Resolves once every run handed over so far has finished. For tests and shutdown. */
  settled(): Promise<void> {
    return this.queue;
  }

  /**
   * Photos for players in stored lineups that the club has no answer for yet, the most recent
   * matches first — the scheduler's sweep, after a restart or a failed download.
   */
  async hostPending(deadlineAt: number): Promise<PlayerPhotoPass> {
    const recheckBefore = new Date(Date.now() - PlayerPhotoService.RECHECK_NONE_MS);
    const rows = await this.prisma.$queryRaw<{ external_ref: string }[]>`
      SELECT l.external_ref
      FROM match_lineup_entries l
      JOIN matches m ON m.id = l.match_id
      LEFT JOIN feed_player_photos p ON p.external_ref = l.external_ref
      WHERE l.external_ref IS NOT NULL
        AND (p.external_ref IS NULL OR (p.version IS NULL AND p.checked_at < ${recheckBefore}))
      GROUP BY l.external_ref
      ORDER BY max(m.kickoff_at) DESC
      LIMIT ${PlayerPhotoService.PASS_CAP}`;
    const ids = rows.map((r) => feedId(r.external_ref)).filter(isProviderPlayerId);
    if (ids.length === 0) return { hosted: 0, none: 0, failed: 0 };

    this.running += 1;
    const run = this.queue.then(() => this.hostMissing(ids, deadlineAt));
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    try {
      return await run;
    } finally {
      this.running -= 1;
    }
  }

  /**
   * The players among `providerIds` the club has no answer for, downloaded one by one until
   * the cap or the deadline. A hosted photo is kept for good; "no photo" is asked again after
   * a month, since the provider adds photos during a season.
   */
  async hostMissing(
    providerIds: readonly number[],
    deadlineAt: number,
  ): Promise<PlayerPhotoPass> {
    const ids = [...new Set(providerIds.filter(isProviderPlayerId))];
    const result: PlayerPhotoPass = { hosted: 0, none: 0, failed: 0 };
    if (ids.length === 0) return result;

    const known = await this.prisma.feedPlayerPhoto.findMany({
      where: { externalRef: { in: ids.map(feedRef) } },
      select: { externalRef: true, version: true, checkedAt: true },
    });
    const byRef = new Map(known.map((row) => [row.externalRef, row]));
    const now = Date.now();
    const due = ids.filter((id) => {
      if ((this.cooldown.get(id) ?? 0) > now) return false;
      const row = byRef.get(feedRef(id));
      if (!row) return true;
      if (row.version) return false;
      return now - row.checkedAt.getTime() > PlayerPhotoService.RECHECK_NONE_MS;
    });

    for (const [index, id] of due.entries()) {
      if (index >= PlayerPhotoService.PASS_CAP || Date.now() > deadlineAt) break;
      if (index > 0 && this.pauseMs > 0) await sleep(this.pauseMs);
      try {
        result[await this.host(id)] += 1;
        this.cooldown.delete(id);
      } catch (error) {
        result.failed += 1;
        this.cooldown.set(id, Date.now() + PlayerPhotoService.RETRY_FAILED_MS);
        this.logger.warn({ err: error, providerPlayerId: id }, 'Player photo not hosted yet');
      }
    }
    return result;
  }

  /**
   * Download one player's photo and record what the club holds for them: a copy, or "none"
   * when the provider has no photo of the player. Throws when the answer is not known yet —
   * the image host unreachable, or something that is not an image — so it is asked again.
   */
  async host(providerId: number): Promise<'hosted' | 'none'> {
    if (!isProviderPlayerId(providerId)) {
      throw new PlayerPhotoRejectedError('not a provider player id');
    }
    const ref = feedRef(providerId);

    const bytes = await this.download(playerPhotoSource(providerId));
    if (bytes === null) {
      await this.record(ref, null);
      return 'none';
    }
    const contentType = sniffCrestType(bytes);
    if (!contentType) throw new PlayerPhotoRejectedError('not a PNG, JPEG, WebP or GIF image');

    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (isKnownPlaceholder(sha256)) {
      await this.record(ref, null);
      return 'none';
    }

    const version = sha256.slice(0, 12);
    // The same picture for two different players is the provider's stand-in, not a photo of
    // either of them: a new silhouette KNOWN_PLACEHOLDERS has not met.
    const twin = await this.prisma.feedPlayerPhoto.findFirst({
      where: { version, externalRef: { not: ref } },
      select: { externalRef: true },
    });
    if (twin) {
      await this.prisma.feedPlayerPhoto.updateMany({
        where: { version },
        data: { version: null, checkedAt: new Date() },
      });
      await this.record(ref, null);
      this.logger.warn(
        { sha256, players: [twin.externalRef, ref] },
        "Two players came with the same photo; treating it as the provider's placeholder",
      );
      return 'none';
    }

    await this.storage.putObject(
      playerPhotoStorageKey(providerId, version),
      bytes,
      contentType,
    );
    await this.record(ref, version);
    return 'hosted';
  }

  /** The club's copy of a player's photo, or null when it holds none. */
  async read(providerId: number): Promise<HostedPlayerPhoto | null> {
    if (!isProviderPlayerId(providerId)) return null;
    const row = await this.prisma.feedPlayerPhoto.findUnique({
      where: { externalRef: feedRef(providerId) },
      select: { version: true },
    });
    const version = row?.version;
    if (!isPhotoVersion(version)) return null;

    const key = playerPhotoStorageKey(providerId, version);
    const cached = this.cache.get(key);
    if (cached) return { version, ...cached };

    const object = await this.storage.getObject(key);
    if (!object) return null;
    // Checked again on the way out, so this endpoint can only ever answer with an image.
    const contentType =
      object.contentType && CREST_IMAGE_TYPES.has(object.contentType)
        ? object.contentType
        : sniffCrestType(object.body);
    if (!contentType) return null;

    this.remember(key, { body: object.body, contentType });
    return { version, body: object.body, contentType };
  }

  private async record(externalRef: string, version: string | null): Promise<void> {
    const checkedAt = new Date();
    await this.prisma.feedPlayerPhoto.upsert({
      where: { externalRef },
      create: { externalRef, version, checkedAt },
      update: { version, checkedAt },
    });
  }

  private remember(key: string, entry: { body: Buffer; contentType: string }): void {
    if (this.cache.size >= PlayerPhotoService.CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, entry);
  }

  /**
   * The bytes of a photo on the provider's image host, or null when it has no photo of the
   * player at all (404). Capped in size whatever the server claims; no credentials of any
   * kind are sent, and a redirect is refused, since it could lead off the host.
   */
  private async download(url: string): Promise<Buffer | null> {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { accept: 'image/png,image/webp,image/jpeg,image/gif' },
        redirect: 'error',
        signal: AbortSignal.timeout(PlayerPhotoService.TIMEOUT_MS),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new PlayerPhotoRejectedError(`image host unreachable: ${reason}`);
    }
    if (res.status === 404) {
      await res.body?.cancel();
      return null;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new PlayerPhotoRejectedError(`image host answered ${res.status}`);
    }

    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > PLAYER_PHOTO_MAX_BYTES) {
      await res.body?.cancel();
      throw new PlayerPhotoRejectedError('image too large');
    }
    const body = res.body as AsyncIterable<Uint8Array> | null;
    if (!body) throw new PlayerPhotoRejectedError('image host sent no body');
    const chunks: Uint8Array[] = [];
    let total = 0;
    // Leaving the loop early, by the throw, cancels the rest of the download.
    for await (const chunk of body) {
      total += chunk.byteLength;
      if (total > PLAYER_PHOTO_MAX_BYTES)
        throw new PlayerPhotoRejectedError('image too large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
