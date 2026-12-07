import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { StorageService, StorageUnavailableError } from './storage.service';

/**
 * Only these are accepted. An allowlist rather than a blocklist: a blocklist is a promise
 * to have thought of everything, and SVG in particular is a script-execution vector
 * dressed as an image, so it is deliberately absent.
 */
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const MAX_BYTES = 8 * 1024 * 1024;

/** Magic numbers, so a file is identified by what it is rather than what it claims. */
const SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    mime: 'image/webp',
    test: (b) =>
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  {
    mime: 'image/avif',
    test: (b) =>
      b.subarray(4, 8).toString('ascii') === 'ftyp' &&
      b.subarray(8, 12).toString('ascii').startsWith('avif'),
  },
];

function sniff(buffer: Buffer): string | null {
  return SIGNATURES.find((s) => s.test(buffer))?.mime ?? null;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Issue a presigned upload URL.
   *
   * The object key is generated here and never accepted from the client. A
   * client-controlled key is a directory-traversal primitive and an overwrite primitive
   * at the same time: `../../` escapes the prefix, and reusing an existing key replaces
   * someone else's image.
   */
  async createUploadUrl(
    params: { declaredMimeType: string; sizeBytes: number },
    actorUserId: string,
  ): Promise<{ assetId: string; uploadUrl: string; expiresInSeconds: number }> {
    if (!ALLOWED_MIME_TYPES.has(params.declaredMimeType)) {
      throw AppError.validation(
        `Unsupported image type. Allowed: ${[...ALLOWED_MIME_TYPES].join(', ')}`,
      );
    }
    if (params.sizeBytes > MAX_BYTES) {
      throw AppError.validation(`Images must be under ${MAX_BYTES / 1024 / 1024} MB`);
    }
    if (params.sizeBytes <= 0) {
      throw AppError.validation('Image is empty');
    }

    const assetId = uuidv7();
    const extension = params.declaredMimeType.split('/')[1] ?? 'bin';
    // Random component so the key cannot be guessed from the asset id alone.
    const key = `media/${assetId}-${randomBytes(8).toString('hex')}.${extension}`;

    await this.prisma.mediaAsset.create({
      data: {
        id: assetId,
        storageKey: key,
        declaredMimeType: params.declaredMimeType,
        sizeBytes: params.sizeBytes,
        uploadedByUserId: actorUserId,
      },
    });

    return {
      assetId,
      uploadUrl: await this.storage.signedUploadUrl(key, params.declaredMimeType),
      expiresInSeconds: 300,
    };
  }

  /**
   * Confirm an upload.
   *
   * This is where the file is actually checked, because until now everything known about
   * it came from the client. The bytes are sniffed for their real type and the stored
   * size is read back from storage rather than trusted from the request — a client that
   * declares 1 MB and uploads 400 MB would otherwise succeed.
   *
   * A rejected asset is deleted from storage immediately. Leaving it costs money and
   * leaves a file nobody has vetted sitting in a bucket.
   */
  async confirmUpload(
    assetId: string,
    // `| undefined` explicitly, because exactOptionalPropertyTypes distinguishes "absent"
    // from "present and undefined", and a DTO with optional fields produces the latter.
    altText: { ar?: string | undefined; he?: string | undefined; en?: string | undefined },
    actorUserId: string,
  ): Promise<{ id: string; url: string }> {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw AppError.notFound('Media asset');
    if (asset.status === 'ready') {
      return { id: asset.id, url: await this.storage.signedDownloadUrl(asset.storageKey) };
    }

    // Alternative text is required, not optional. Without it the image is invisible to a
    // supporter using a screen reader, and "we will add it later" never happens.
    //
    // Deliberately NOT a rejection: the asset stays `pending` and the bytes stay in
    // storage, so the editor can supply the text and confirm again. An earlier version
    // deleted the upload here, which made a correctable mistake cost a re-upload — the
    // sort of hostility that teaches people to paste "image" into the field and move on,
    // defeating the point of requiring it at all.
    if (!altText.ar?.trim() && !altText.he?.trim() && !altText.en?.trim()) {
      throw AppError.validation(
        'Alternative text is required in at least one language before an image can be used.',
      );
    }

    // Both reads are wrapped together, and nothing below this may run on a storage
    // failure. `readPrefix` returning null used to be indistinguishable from "the bytes
    // are not a recognised image", which fell through to `reject` — and `reject` deletes
    // the object. A storage blip therefore destroyed a perfectly good upload and told the
    // editor their file was not a supported image.
    //
    // That sits twenty lines below a deliberate decision not to delete an upload over
    // *missing alt text*, on the grounds that making a correctable mistake cost a
    // re-upload is hostile. An outage is not even the editor's mistake.
    let head: Awaited<ReturnType<StorageService['head']>>;
    let prefix: Buffer | null;
    try {
      head = await this.storage.head(asset.storageKey);
      // Read before any judgement is passed, so no branch between here and the verdict can
      // reach `reject` on an outage.
      prefix = head ? await this.storage.readPrefix(asset.storageKey) : null;
    } catch (error) {
      if (!(error instanceof StorageUnavailableError)) throw error;
      this.logger.error({ err: error, assetId }, 'Could not read a pending upload back');
      // The asset stays `pending`: the bytes are still there and confirming again is all
      // this needs once storage is answering.
      throw AppError.unavailable(
        'Storage is not responding, so this upload could not be checked. Nothing has been ' +
          'lost — try again shortly.',
      );
    }

    if (!head) {
      throw AppError.validation('The upload did not complete. Try again.');
    }
    if (head.sizeBytes > MAX_BYTES) {
      await this.reject(asset.id, asset.storageKey, 'file exceeds size limit', actorUserId);
      throw AppError.validation(`Images must be under ${MAX_BYTES / 1024 / 1024} MB`);
    }

    const detected = prefix ? sniff(prefix) : null;

    if (!detected || !ALLOWED_MIME_TYPES.has(detected)) {
      await this.reject(
        asset.id,
        asset.storageKey,
        `content is not an allowed image type (detected: ${detected ?? 'unknown'})`,
        actorUserId,
      );
      throw AppError.validation('That file is not a supported image.');
    }
    if (detected !== asset.declaredMimeType) {
      // Not necessarily an attack — browsers mislabel often enough — but the detected
      // type is what gets recorded, because it is the one that is true.
      this.logger.warn(
        { assetId, declared: asset.declaredMimeType, detected },
        'Declared media type did not match the file contents',
      );
    }

    await this.prisma.mediaAsset.update({
      where: { id: asset.id },
      data: {
        status: 'ready',
        detectedMimeType: detected,
        sizeBytes: head.sizeBytes,
        confirmedAt: new Date(),
        altTextAr: altText.ar?.trim() || null,
        altTextHe: altText.he?.trim() || null,
        altTextEn: altText.en?.trim() || null,
      },
    });

    await this.audit.record({
      action: 'media.uploaded',
      entityType: 'media_asset',
      entityId: asset.id,
      actorUserId,
      afterState: { detectedMimeType: detected, sizeBytes: head.sizeBytes },
    });

    return { id: asset.id, url: await this.storage.signedDownloadUrl(asset.storageKey) };
  }

  private async reject(
    id: string,
    key: string,
    reason: string,
    actorUserId: string,
  ): Promise<void> {
    await this.prisma.mediaAsset.update({
      where: { id },
      data: { status: 'rejected', rejectedReason: reason },
    });
    await this.storage.delete(key);
    await this.audit.record({
      action: 'media.rejected',
      entityType: 'media_asset',
      entityId: id,
      actorUserId,
      reason,
    });
  }

  /** Resolves an asset to a URL a client can fetch, plus its alternative text. */
  async resolve(
    assetId: string,
    locale: string,
  ): Promise<{ url: string; altText: string | null } | null> {
    const asset = await this.prisma.mediaAsset.findFirst({
      where: { id: assetId, status: 'ready' },
    });
    if (!asset) return null;

    const alt =
      (locale === 'ar' && asset.altTextAr) ||
      (locale === 'he' && asset.altTextHe) ||
      (locale === 'en' && asset.altTextEn) ||
      // Same fallback order as everywhere else: Arabic first.
      asset.altTextAr ||
      asset.altTextHe ||
      asset.altTextEn ||
      null;

    return { url: await this.storage.signedDownloadUrl(asset.storageKey), altText: alt };
  }

  /**
   * The id back, if the asset may be attached to something; a validation error otherwise.
   *
   * Only a confirmed asset qualifies. A pending one has not been verified — its bytes may not
   * be an image at all — and a rejected one has already been deleted from storage, so
   * attaching either would put a broken or unvetted picture in front of supporters. The same
   * rule articles and the squad apply to their own pictures, here so that new callers share
   * one copy of it rather than writing a fourth.
   */
  async requireReady(assetId: string): Promise<string> {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id: assetId },
      select: { status: true },
    });
    if (!asset) throw AppError.validation('That image does not exist');
    if (asset.status !== 'ready') {
      throw AppError.validation(
        'That image has not finished uploading, or was rejected. Upload it again.',
      );
    }
    return assetId;
  }
}
