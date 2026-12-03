import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { MediaService } from './media.service';
import { StorageUnavailableError } from './storage.service';
import { AppError } from '@/shared/errors/error-codes';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { StorageService } from './storage.service';
import type { AuditService } from '@/shared/audit/audit.service';

/**
 * Confirming an upload while storage is failing.
 *
 * `head` and `readPrefix` both returned `null` for *every* failure — a missing object and
 * an unreachable service alike. `confirmUpload` could only read that as "these bytes are
 * not a recognised image", which falls through to `reject`, and `reject` **deletes the
 * object**. So a storage blip destroyed a perfectly good upload and told the editor their
 * file was not a supported image.
 *
 * The seam matters: `head` is one small metadata call and `readPrefix` transfers a body, so
 * the realistic failure is exactly the one exercised here — head succeeds, the read does
 * not. Confirmed against the running stack that a *total* storage outage takes the milder
 * `head` branch, which is why that alone never exposed this.
 *
 * Storage is a stub because the property under test is what the service does with a
 * failure, and the only way to get one from real storage is to break it mid-request.
 */
class FakeStorage {
  readonly deleted: string[] = [];
  headResult: { sizeBytes: number; contentType: string | null } | null = {
    sizeBytes: 70,
    contentType: 'image/png',
  };
  failRead = false;
  failHead = false;

  head(): Promise<{ sizeBytes: number; contentType: string | null } | null> {
    if (this.failHead) return Promise.reject(new StorageUnavailableError('head', null));
    return Promise.resolve(this.headResult);
  }

  readPrefix(): Promise<Buffer | null> {
    if (this.failRead) return Promise.reject(new StorageUnavailableError('read', null));
    // A real PNG signature, so the only thing that can fail this test is the failure
    // handling itself.
    return Promise.resolve(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
    );
  }

  delete(key: string): Promise<boolean> {
    this.deleted.push(key);
    return Promise.resolve(true);
  }

  signedDownloadUrl(key: string): Promise<string> {
    return Promise.resolve(`https://storage.test/${key}`);
  }
}

const audit = { record: () => Promise.resolve() } as unknown as AuditService;

let storage: FakeStorage;
let service: MediaService;
const created: string[] = [];

beforeEach(() => {
  storage = new FakeStorage();
  service = new MediaService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
    audit,
  );
});

afterAll(async () => {
  if (created.length) {
    await prisma.mediaAsset.deleteMany({ where: { id: { in: created } } });
  }
  await closeDatabase();
});

async function pendingAsset(): Promise<{ id: string; key: string }> {
  const id = randomUUID();
  const key = `confirm-test/${id}.png`;
  await prisma.mediaAsset.create({
    data: { id, storageKey: key, status: 'pending', declaredMimeType: 'image/png' },
  });
  created.push(id);
  return { id, key };
}

const ALT = { ar: 'صورة', he: undefined, en: undefined };

describe('confirming an upload when storage fails', () => {
  it('does not delete the upload', async () => {
    // The one that matters. Everything else here is about wording; this is the editor's
    // file still existing.
    const { id, key } = await pendingAsset();
    storage.failRead = true;

    await expect(service.confirmUpload(id, ALT, 'system')).rejects.toThrow();

    expect(storage.deleted).not.toContain(key);
  });

  it('leaves the asset pending, so confirming again is all it needs', async () => {
    const { id } = await pendingAsset();
    storage.failRead = true;

    await service.confirmUpload(id, ALT, 'system').catch(() => undefined);

    const after = await prisma.mediaAsset.findUnique({ where: { id } });
    expect(after?.status).toBe('pending');
    expect(after?.rejectedReason).toBeNull();
  });

  it('says storage is unavailable rather than blaming the file', async () => {
    const { id } = await pendingAsset();
    storage.failRead = true;

    const error = await service.confirmUpload(id, ALT, 'system').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('SERVICE_UNAVAILABLE');
    expect((error as AppError).message).not.toMatch(/not a supported image/i);
  });

  it('does the same when the metadata call is the one that fails', async () => {
    const { id, key } = await pendingAsset();
    storage.failHead = true;

    const error = await service.confirmUpload(id, ALT, 'system').catch((e: unknown) => e);

    expect((error as AppError).code).toBe('SERVICE_UNAVAILABLE');
    expect(storage.deleted).not.toContain(key);
  });

  it('still rejects a file that genuinely is not an image', async () => {
    // The distinction is worth nothing if it swallows the real case. This is the check
    // that stops "never reject on a read failure" from becoming "never reject".
    const { id, key } = await pendingAsset();
    storage.readPrefix = () => Promise.resolve(Buffer.from('<?xml version="1.0"?><svg'));

    const error = await service.confirmUpload(id, ALT, 'system').catch((e: unknown) => e);

    expect((error as AppError).code).toBe('VALIDATION_ERROR');
    expect(storage.deleted).toContain(key);
    const after = await prisma.mediaAsset.findUnique({ where: { id } });
    expect(after?.status).toBe('rejected');
  });

  it('still reports a genuinely missing object as an incomplete upload', async () => {
    // `head` returning null now means one thing only: the object is not there.
    const { id } = await pendingAsset();
    storage.headResult = null;

    const error = await service.confirmUpload(id, ALT, 'system').catch((e: unknown) => e);

    expect((error as AppError).code).toBe('VALIDATION_ERROR');
    expect((error as AppError).message).toMatch(/did not complete/i);
  });

  it('confirms normally when storage is healthy', async () => {
    const { id } = await pendingAsset();

    const result = await service.confirmUpload(id, ALT, 'system');

    expect(result.id).toBe(id);
    const after = await prisma.mediaAsset.findUnique({ where: { id } });
    expect(after?.status).toBe('ready');
    expect(after?.detectedMimeType).toBe('image/png');
  });
});
