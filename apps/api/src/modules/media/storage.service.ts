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
 * MinIO locally, any S3-compatible provider in deployed environments. Firebase Storage
 * stays disabled — see docs/STORAGE_ASSESSMENT.md.
 *
 * Uploads go **directly from the browser to storage** using a presigned URL. Proxying
 * bytes through the API would make every image upload occupy a Node process for the
 * duration of the transfer, which is precisely the wrong thing to do to an API that also
 * has to serve match-day traffic.
 */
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

  /** Presigned GET, for serving media without making the bucket public. */
  async signedDownloadUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      { expiresIn: expiresInSeconds },
    );
  }

  async head(key: string): Promise<{ sizeBytes: number; contentType: string | null } | null> {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      );
      return {
        sizeBytes: result.ContentLength ?? 0,
        contentType: result.ContentType ?? null,
      };
    } catch {
      return null;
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
      for await (const chunk of stream) chunks.push(chunk);
      return Buffer.concat(chunks);
    } catch {
      return null;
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
