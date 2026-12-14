import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { loadEnv } from '@/config/env';

/**
 * Object storage.
 *
 * Silo (a maintained MinIO fork) locally, any S3-compatible provider in deployed
 * environments. Firebase Storage stays disabled — see docs/STORAGE_ASSESSMENT.md.
 *
 * Uploads go **directly from the browser to storage** using a presigned URL. Proxying
 * bytes through the API would make every image upload occupy a Node process for the
 * duration of the transfer, which is precisely the wrong thing to do to an API that also
 * has to serve match-day traffic.
 */
/**
 * Storage did not answer.
 *
 * Deliberately not the same as "the object is not there". `head` and `readPrefix` used to
 * return `null` for both, and the caller could only read that as "the file is missing or
 * unreadable" — so a storage outage was reported to an editor as a problem with their file,
 * and on the `readPrefix` path it **deleted the upload** on the way out. An outage that
 * destroys the thing it failed to read is not an outage anyone can recover from.
 */
export class StorageUnavailableError extends Error {
  constructor(
    readonly operation: string,
    readonly underlying: unknown,
  ) {
    super(`Storage did not answer a ${operation} request`);
    this.name = 'StorageUnavailableError';
  }
}

/**
 * Did this failure mean the object is genuinely absent?
 *
 * `NotFound` is what HeadObject raises, `NoSuchKey` what GetObject raises, and the status
 * code is the backstop for providers that name things differently. Everything else —
 * connection refused, timeout, bad credentials, a broken stream part-way through a read —
 * is the service failing to answer, and is not evidence about the object either way.
 */
export function isGenuinelyAbsent(error: unknown): boolean {
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e?.name === 'NotFound' || e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404
  );
}

/** Download links are signed per window this long; see StorageService.signedDownloadUrl. */
export const SIGNING_WINDOW_SECONDS = 15 * 60;

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly env = loadEnv();
  private readonly client: S3Client;

  constructor() {
    this.client = new S3Client({
      endpoint: this.env.S3_ENDPOINT,
      region: this.env.S3_REGION,
      forcePathStyle: this.env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: this.env.S3_ACCESS_KEY,
        secretAccessKey: this.env.S3_SECRET_KEY,
      },
    });
  }

  async onModuleInit(): Promise<void> {
    // Create the bucket if it is missing, so a fresh checkout works after
    // `docker compose up` without a manual setup step nobody remembers.
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.env.S3_BUCKET }));
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.env.S3_BUCKET }));
        this.logger.log(`Created bucket ${this.env.S3_BUCKET}`);
      } catch (error) {
        // Storage being unavailable must not stop the API from booting. Everything other
        // than media keeps working, and the readiness probe reports the degradation.
        this.logger.error({ err: error }, 'Could not ensure storage bucket exists');
      }
    }
  }

  /** Presigned PUT. Short-lived: it is a write capability, not a link to share. */
  async signedUploadUrl(
    key: string,
    contentType: string,
    expiresInSeconds = 300,
  ): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.env.S3_BUCKET,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn: expiresInSeconds },
    );
  }

  /**
   * Presigned GET, for serving media without making the bucket public.
   *
   * The same object gets the same link for a quarter of an hour: the link is signed as of the
   * start of the current SIGNING_WINDOW_SECONDS and lasts that much longer, so it is still good
   * for at least `expiresInSeconds` after it is handed out. A page whose content did not change
   * is then the same bytes, which its ETag answers with 304 Not Modified, and an app's image
   * cache, keyed by the link, finds the picture it already has instead of downloading it again.
   */
  async signedDownloadUrl(
    key: string,
    expiresInSeconds = 3600,
    now: number = Date.now(),
  ): Promise<string> {
    const windowMs = SIGNING_WINDOW_SECONDS * 1000;
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      {
        expiresIn: expiresInSeconds + SIGNING_WINDOW_SECONDS,
        signingDate: new Date(Math.floor(now / windowMs) * windowMs),
      },
    );
  }

  /** `null` means the object is not there. Anything else throws — see the class above. */
  async head(key: string): Promise<{ sizeBytes: number; contentType: string | null } | null> {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      );
      return {
        sizeBytes: result.ContentLength ?? 0,
        contentType: result.ContentType ?? null,
      };
    } catch (error) {
      if (isGenuinelyAbsent(error)) return null;
      this.logger.error({ err: error, key }, 'Storage did not answer a head request');
      throw new StorageUnavailableError('head', error);
    }
  }

  /** First bytes of an object, for sniffing what the file actually is. */
  async readPrefix(key: string, bytes = 4100): Promise<Buffer | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.env.S3_BUCKET,
          Key: key,
          Range: `bytes=0-${bytes - 1}`,
        }),
      );
      const chunks: Uint8Array[] = [];
      const stream = result.Body as AsyncIterable<Uint8Array> | undefined;
      if (!stream) return null;
      // A stream that breaks part-way through lands in the catch below, and that is the
      // realistic failure here: `head` is one small metadata call while this transfers a
      // body, so this is the call that fails when the two disagree.
      for await (const chunk of stream) chunks.push(chunk);
      return Buffer.concat(chunks);
    } catch (error) {
      if (isGenuinelyAbsent(error)) return null;
      this.logger.error({ err: error, key }, 'Storage did not answer a read request');
      throw new StorageUnavailableError('read', error);
    }
  }

  /**
   * Writes an object the API produced itself, such as the club's copy of a team crest.
   *
   * Small objects only: the body is held in memory. Uploads from people still go straight
   * from the browser to storage — see the class comment.
   */
  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.env.S3_BUCKET,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
    } catch (error) {
      this.logger.error({ err: error, key }, 'Storage did not answer a write request');
      throw new StorageUnavailableError('write', error);
    }
  }

  /**
   * A whole object, for the small images the API serves itself.
   *
   * `null` means the object is not there. Anything else throws — see the class above.
   */
  async getObject(key: string): Promise<{ body: Buffer; contentType: string | null } | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      );
      const stream = result.Body as AsyncIterable<Uint8Array> | undefined;
      if (!stream) return null;
      const chunks: Uint8Array[] = [];
      for await (const chunk of stream) chunks.push(chunk);
      return { body: Buffer.concat(chunks), contentType: result.ContentType ?? null };
    } catch (error) {
      if (isGenuinelyAbsent(error)) return null;
      this.logger.error({ err: error, key }, 'Storage did not answer a read request');
      throw new StorageUnavailableError('read', error);
    }
  }

  /**
   * Removes an object, reporting whether it actually went.
   *
   * The failure is logged rather than thrown, because most callers are cleaning up after
   * something that has already succeeded and should not be failed by the cleanup. The
   * return value exists for the one caller that needs to know: the sweeper deletes the
   * database row only once the object is gone, so a failed delete leaves a record of an
   * object that is still there rather than orphaning it silently.
   */
  async delete(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      );
      return true;
    } catch (error) {
      this.logger.warn({ err: error, key }, 'Failed to delete object');
      return false;
    }
  }

  async isReachable(): Promise<boolean> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.env.S3_BUCKET }));
      return true;
    } catch {
      return false;
    }
  }
}
