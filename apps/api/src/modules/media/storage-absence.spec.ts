import { describe, expect, it } from 'vitest';

import { isGenuinelyAbsent } from './storage.service';

/**
 * "The object is not there" against "storage did not answer".
 *
 * Everything downstream turns on this one distinction. Get it wrong in the permissive
 * direction and a storage outage is treated as a missing file — which is how a confirm
 * ended up deleting a perfectly good upload and telling the editor their file was not a
 * supported image. Get it wrong in the strict direction and a genuinely absent object
 * raises a 503 forever instead of "the upload did not complete".
 *
 * The shapes below are what the AWS SDK actually raises, not invented ones.
 */
describe('isGenuinelyAbsent', () => {
  it('recognises what HeadObject raises for a missing key', () => {
    expect(isGenuinelyAbsent({ name: 'NotFound', $metadata: { httpStatusCode: 404 } })).toBe(
      true,
    );
  });

  it('recognises what GetObject raises for a missing key', () => {
    expect(isGenuinelyAbsent({ name: 'NoSuchKey', $metadata: { httpStatusCode: 404 } })).toBe(
      true,
    );
  });

  it('falls back to the status code when the name is unfamiliar', () => {
    // Not every S3-compatible provider names its errors the way AWS does, and this project
    // runs on MinIO locally and something else in production.
    expect(
      isGenuinelyAbsent({ name: 'SomeProviderError', $metadata: { httpStatusCode: 404 } }),
    ).toBe(true);
  });

  it('does not treat a refused connection as a missing object', () => {
    expect(isGenuinelyAbsent({ name: 'Error', message: 'connect ECONNREFUSED' })).toBe(false);
  });

  it('does not treat a timeout as a missing object', () => {
    expect(isGenuinelyAbsent({ name: 'TimeoutError', $metadata: { httpStatusCode: 0 } })).toBe(
      false,
    );
  });

  it('does not treat bad credentials as a missing object', () => {
    // A 403 says the object may well exist and we were not allowed to look. Reading that
    // as "absent" would delete an upload over a misconfigured key.
    expect(
      isGenuinelyAbsent({ name: 'AccessDenied', $metadata: { httpStatusCode: 403 } }),
    ).toBe(false);
  });

  it('does not treat a server error as a missing object', () => {
    expect(
      isGenuinelyAbsent({ name: 'InternalError', $metadata: { httpStatusCode: 500 } }),
    ).toBe(false);
  });

  it('does not treat a broken stream as a missing object', () => {
    // This is the realistic one. `readPrefix` transfers a body, and a connection that
    // drops part-way through arrives here with no status code at all.
    expect(isGenuinelyAbsent(new Error('aborted'))).toBe(false);
  });

  it('survives a thrown value that is not an object', () => {
    expect(isGenuinelyAbsent(null)).toBe(false);
    expect(isGenuinelyAbsent(undefined)).toBe(false);
    expect(isGenuinelyAbsent('NotFound')).toBe(false);
  });
});
