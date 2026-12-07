import { createHash } from 'node:crypto';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { loadEnv } from '@/config/env';
import { PrismaService } from '@/shared/database/prisma.service';
import { StorageService } from '../../media/storage.service';
import { CREST_IMAGE_TYPES, sniffCrestType } from '../crests/crest';
import {
  CLUB_SITE_ORIGINAL_MAX_BYTES,
  CLUB_SITE_PAGE_MAX_BYTES,
  CLUB_SITE_PHOTO_MAX_BYTES,
  CLUB_SITE_PLAYERS_PAGE,
  clubPhotoStorageKey,
  isClubMediaUrl,
  isClubPhotoVersion,
  isClubSitePlayerId,
  parsePlayersPage,
  resizedPhotoSource,
  type SitePlayer,
} from './club-site';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export interface ClubSiteSync {
  /** Players on the page. */
  players: number;
  /** Photos copied to the club's storage on this run. */
  hosted: number;
  /** Downloads that failed; tried again on the next run. */
  failed: number;
}

export interface HostedClubPhoto {
  version: string;
  body: Buffer;
  contentType: string;
}

/**
 * The club website's squad page and the club's copies of its photos. See club-site.ts.
 *
 * Read twice a day, and on boot when the last read is older than that: the page is one
 * request, and a photo is downloaded only when the page shows a different one than last time.
 * Runs on its own timer, never inside the live data feed's pass, so a slow website cannot
 * hold up a match in progress.
 */
@Injectable()
export class ClubSitePhotoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ClubSitePhotoService.name);
  private readonly env = loadEnv();

  static readonly SYNC_MS = 12 * HOUR;
  private static readonly FIRST_RUN_MS = 20_000;
  private static readonly TIMEOUT_MS = 15_000;
  private static readonly STORAGE_TIMEOUT_MS = 20_000;
  private static readonly PAUSE_MS = 250;
  private static readonly CACHE_ENTRIES = 60;

  private readonly cache = new Map<string, { body: Buffer; contentType: string }>();
  private timer: NodeJS.Timeout | undefined;
  private firstRun: NodeJS.Timeout | undefined;
  private running: Promise<ClubSiteSync> | null = null;

  /** Between downloads. Settable so a test need not wait. */
  pauseMs = ClubSitePhotoService.PAUSE_MS;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  onModuleInit(): void {
    // Not under test: a timer that outlives the suite hangs it; tests call sync().
    if (this.env.NODE_ENV === 'test') return;
    this.firstRun = setTimeout(() => void this.syncIfDue(), ClubSitePhotoService.FIRST_RUN_MS);
    this.timer = setInterval(() => void this.syncIfDue(), HOUR);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.firstRun) clearTimeout(this.firstRun);
  }

  /** A sync when the last one is older than SYNC_MS. Errors are logged, never thrown. */
  async syncIfDue(now = Date.now()): Promise<void> {
    try {
      const last = await this.prisma.clubSitePlayer.aggregate({ _max: { checkedAt: true } });
      const at = last._max.checkedAt?.getTime() ?? 0;
      const missing = await this.prisma.clubSitePlayer.count({
        where: { listed: true, version: null },
      });
      // Photos still missing are tried again within the hour, not half a day later.
      const due = now - at >= (missing > 0 ? HOUR : ClubSitePhotoService.SYNC_MS) - MINUTE;
      if (!due) return;
      const result = await this.sync();
      this.logger.log(result, 'Club website squad page read');
    } catch (error) {
      this.logger.warn(
        { err: error },
        'Reading the club website squad page failed; will retry',
      );
    }
  }

  /** Read the page and copy any photo the club does not hold yet. One run at a time. */
  sync(): Promise<ClubSiteSync> {
    if (!this.running) {
      this.running = this.runSync().finally(() => {
        this.running = null;
      });
    }
    return this.running;
  }

  private async runSync(): Promise<ClubSiteSync> {
    const html = (
      await this.download(CLUB_SITE_PLAYERS_PAGE, CLUB_SITE_PAGE_MAX_BYTES, 'text/html')
    ).toString('utf8');
    const players = parsePlayersPage(html);
    // A page that has changed shape says nothing about who left: keep everyone.
    if (players.length === 0)
      throw new Error('No players found on the club website squad page');

    const result: ClubSiteSync = { players: players.length, hosted: 0, failed: 0 };
    const known = new Map(
      (
        await this.prisma.clubSitePlayer.findMany({
          select: { id: true, imageSource: true, version: true },
        })
      ).map((row) => [row.id, row]),
    );
    const checkedAt = new Date();
    let downloads = 0;

    for (const player of players) {
      const names = {
        nameAr: player.nameAr,
        nameEn: player.nameEn,
        nameHe: player.nameHe,
        shirtNumber: player.shirtNumber,
        listed: true,
        checkedAt,
      };
      await this.prisma.clubSitePlayer.upsert({
        where: { id: player.id },
        create: { id: player.id, ...names },
        update: names,
      });

      const row = known.get(player.id);
      if (!player.image || (row?.imageSource === player.image && row.version)) continue;
      if (downloads > 0 && this.pauseMs > 0) await sleep(this.pauseMs);
      downloads += 1;
      try {
        await this.host(player);
        result.hosted += 1;
      } catch (error) {
        result.failed += 1;
        this.logger.warn(
          { err: error, player: player.id },
          'Club website photo not copied yet',
        );
      }
    }

    await this.prisma.clubSitePlayer.updateMany({
      where: { id: { notIn: players.map((p) => p.id) }, listed: true },
      data: { listed: false },
    });
    return result;
  }

  /** Copy one player's photo, through the website's resizer, or the original if that fails. */
  private async host(player: SitePlayer): Promise<void> {
    const image = player.image;
    if (!image || !isClubMediaUrl(image)) throw new Error('not a club media URL');

    let bytes: Buffer;
    try {
      bytes = await this.download(
        resizedPhotoSource(image),
        CLUB_SITE_PHOTO_MAX_BYTES,
        'image/webp,image/png',
      );
    } catch {
      bytes = await this.download(image, CLUB_SITE_ORIGINAL_MAX_BYTES, 'image/png,image/webp');
    }
    const contentType = sniffCrestType(bytes);
    if (!contentType) throw new Error('not a PNG, JPEG, WebP or GIF image');

    const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    await withTimeout(
      this.storage.putObject(clubPhotoStorageKey(player.id, version), bytes, contentType),
      ClubSitePhotoService.STORAGE_TIMEOUT_MS,
    );
    await this.prisma.clubSitePlayer.update({
      where: { id: player.id },
      data: { version, imageSource: image },
    });
  }

  /** The club's copy of a website player's photo, or null when it holds none. */
  async read(id: string): Promise<HostedClubPhoto | null> {
    if (!isClubSitePlayerId(id)) return null;
    const row = await this.prisma.clubSitePlayer.findUnique({
      where: { id },
      select: { version: true },
    });
    const version = row?.version;
    if (!isClubPhotoVersion(version)) return null;

    const key = clubPhotoStorageKey(id, version);
    const cached = this.cache.get(key);
    if (cached) return { version, ...cached };

    const object = await this.storage.getObject(key);
    if (!object) return null;
    const contentType =
      object.contentType && CREST_IMAGE_TYPES.has(object.contentType)
        ? object.contentType
        : sniffCrestType(object.body);
    if (!contentType) return null;

    if (this.cache.size >= ClubSitePhotoService.CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { body: object.body, contentType });
    return { version, body: object.body, contentType };
  }

  /**
   * The bytes at a URL on the club's website, capped in size whatever the server claims. No
   * credentials are sent, and a redirect is refused, since it could lead off the site.
   */
  private async download(url: string, maxBytes: number, accept: string): Promise<Buffer> {
    const res = await fetch(url, {
      headers: { accept },
      redirect: 'error',
      signal: AbortSignal.timeout(ClubSitePhotoService.TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`club website answered ${res.status}`);
    }
    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > maxBytes) {
      await res.body?.cancel();
      throw new Error('response too large');
    }
    const body = res.body as AsyncIterable<Uint8Array> | null;
    if (!body) throw new Error('club website sent no body');
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of body) {
      total += chunk.byteLength;
      if (total > maxBytes) throw new Error('response too large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('storage write timed out')), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}
