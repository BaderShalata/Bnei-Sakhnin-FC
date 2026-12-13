import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { StorageService } from '../../media/storage.service';
import {
  CREST_IMAGE_TYPES,
  CREST_MAX_BYTES,
  PROVIDER_URL_MARK,
  crestStorageKey,
  hostedCrestPath,
  hostedCrestVersion,
  isCrestSource,
  isTeamId,
  sniffCrestType,
} from './crest';

/** A logo the backend will not keep: unsafe, unavailable, too large, or not an image. */
export class CrestRejectedError extends Error {
  constructor(reason: string) {
    super(`Crest not hosted: ${reason}`);
    this.name = 'CrestRejectedError';
  }
}

export interface HostedCrest {
  version: string;
  body: Buffer;
  contentType: string;
}

/**
 * The club's own copies of team crests: fetched once by the backend, served by this API.
 *
 * See crest.ts for why. Downloading is the feed's business (the importer and the scheduler
 * call `assign` and `hostPending`); serving is the public endpoint's (`read`).
 */
@Injectable()
export class TeamCrestService {
  private readonly logger = new Logger(TeamCrestService.name);

  private static readonly TIMEOUT_MS = 10_000;
  /** Every club in a league several times over; a crest is a few kilobytes. */
  private static readonly CACHE_ENTRIES = 100;

  /**
   * Keyed by storage key, which carries the image's hash, so an entry is never stale: a new
   * image is a new key. Saves a storage round trip for every supporter opening the table.
   */
  private readonly cache = new Map<string, { body: Buffer; contentType: string }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /**
   * Download a logo and keep the club's copy. Returns the path to store in crest_url.
   *
   * Throws on anything unsafe or unavailable; callers decide what a failure means.
   */
  async host(teamId: string, sourceUrl: string): Promise<string> {
    if (!isTeamId(teamId)) throw new CrestRejectedError('not a team id');
    if (!isCrestSource(sourceUrl)) throw new CrestRejectedError('not the provider image host');

    const bytes = await this.download(sourceUrl);
    const contentType = sniffCrestType(bytes);
    if (!contentType) throw new CrestRejectedError('not a PNG, JPEG, WebP or GIF image');

    const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    await this.storage.putObject(crestStorageKey(teamId, version), bytes, contentType);
    return hostedCrestPath(teamId, version);
  }

  /**
   * Host a logo and point the team at the copy.
   *
   * Only over no crest or the provider's own URL, and never the club's: a crest someone set
   * while the download ran wins. Returns the path, or null when the team took another crest
   * meanwhile — in which case the stored copy stays, since a concurrent run may have just
   * pointed the team at the very same object.
   */
  async assign(teamId: string, sourceUrl: string): Promise<string | null> {
    const path = await this.host(teamId, sourceUrl);
    const { count } = await this.prisma.team.updateMany({
      where: {
        id: teamId,
        isClub: false,
        OR: [{ crestUrl: null }, { crestUrl: { contains: PROVIDER_URL_MARK } }],
      },
      data: { crestUrl: path },
    });
    return count > 0 ? path : null;
  }

  /**
   * Every team still carrying a provider URL, switched to the club's own copy.
   *
   * Those are rows written before the club hosted crests itself. Stops at `deadlineAt` so a
   * slow image host cannot hold the feed; what is left is picked up next time. A provider URL
   * on a host this backend never downloads from is cleared, so it cannot reach a response,
   * and the next import offers the logo again.
   */
  async hostPending(
    deadlineAt: number,
  ): Promise<{ hosted: number; failed: number; cleared: number }> {
    const rows = await this.prisma.team.findMany({
      where: { isClub: false, crestUrl: { contains: PROVIDER_URL_MARK } },
      select: { id: true, crestUrl: true },
      orderBy: { id: 'asc' },
    });

    const result = { hosted: 0, failed: 0, cleared: 0 };
    for (const row of rows) {
      if (Date.now() > deadlineAt) break;
      const source = row.crestUrl;
      if (!source) continue;

      if (!isCrestSource(source)) {
        const { count } = await this.prisma.team.updateMany({
          where: { id: row.id, crestUrl: source },
          data: { crestUrl: null },
        });
        result.cleared += count;
        continue;
      }

      try {
        if (await this.assign(row.id, source)) result.hosted += 1;
      } catch (error) {
        result.failed += 1;
        this.logger.warn(
          { err: error, teamId: row.id },
          'Team crest not hosted yet; will retry',
        );
      }
    }
    return result;
  }

  /** The club's copy of a team's current crest, or null when it has none. */
  async read(teamId: string): Promise<HostedCrest | null> {
    if (!isTeamId(teamId)) return null;
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { crestUrl: true },
    });
    const version = hostedCrestVersion(teamId, team?.crestUrl ?? null);
    if (!version) return null;

    const key = crestStorageKey(teamId, version);
    const cached = this.cache.get(key);
    if (cached) return { version, ...cached };

    const object = await this.storage.getObject(key);
    if (!object) return null;
    // The stored type was set from the bytes when the copy was made; checked again so this
    // endpoint can only ever answer with an image.
    const contentType =
      object.contentType && CREST_IMAGE_TYPES.has(object.contentType)
        ? object.contentType
        : sniffCrestType(object.body);
    if (!contentType) return null;

    this.remember(key, { body: object.body, contentType });
    return { version, body: object.body, contentType };
  }

  private remember(key: string, entry: { body: Buffer; contentType: string }): void {
    if (this.cache.size >= TeamCrestService.CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, entry);
  }

  /**
   * The bytes at an allowlisted https URL, capped in size whatever the server claims.
   *
   * No credentials of any kind are sent: this is the provider's image host, not its API, and
   * the API key goes nowhere but the API. Redirects are refused, since one could lead off
   * the allowlisted host.
   */
  private async download(url: string): Promise<Buffer> {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { accept: 'image/png,image/webp,image/jpeg,image/gif' },
        redirect: 'error',
        signal: AbortSignal.timeout(TeamCrestService.TIMEOUT_MS),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new CrestRejectedError(`image host unreachable: ${reason}`);
    }
    if (!res.ok) throw new CrestRejectedError(`image host answered ${res.status}`);

    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > CREST_MAX_BYTES) {
      await res.body?.cancel();
      throw new CrestRejectedError('image too large');
    }

    const body = res.body as AsyncIterable<Uint8Array> | null;
    if (!body) throw new CrestRejectedError('image host sent no body');
    const chunks: Uint8Array[] = [];
    let total = 0;
    // Leaving the loop early, by the throw, cancels the rest of the download.
    for await (const chunk of body) {
      total += chunk.byteLength;
      if (total > CREST_MAX_BYTES) throw new CrestRejectedError('image too large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
}
