import { randomBytes } from 'node:crypto';

/**
 * UUIDv7 — time-ordered, 128-bit.
 *
 * Chosen over v4 for primary keys (docs/DATABASE_ERD.md §1). v4 keys are random, so
 * inserts scatter across the B-tree and fragment it; v7 keys embed a millisecond
 * timestamp in the high bits, so inserts are append-mostly and index locality is good.
 * They remain non-enumerable, unlike sequential integers — knowing one id tells you
 * nothing useful about another, which matters for anything user-facing.
 *
 * Layout (RFC 9562):
 *   48 bits  unix timestamp in milliseconds
 *    4 bits  version (7)
 *   12 bits  random
 *    2 bits  variant (10)
 *   62 bits  random
 */
export function uuidv7(now: number = Date.now()): string {
  const bytes = randomBytes(16);

  // 48-bit big-endian timestamp.
  bytes[0] = (now / 2 ** 40) & 0xff;
  bytes[1] = (now / 2 ** 32) & 0xff;
  bytes[2] = (now / 2 ** 24) & 0xff;
  bytes[3] = (now / 2 ** 16) & 0xff;
  bytes[4] = (now / 2 ** 8) & 0xff;
  bytes[5] = now & 0xff;

  // Version 7 in the high nibble of byte 6.
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  // Variant 10 in the high bits of byte 8.
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

/** Extract the creation timestamp encoded in a UUIDv7. */
export function uuidv7Timestamp(uuid: string): Date {
  const hex = uuid.replace(/-/g, '').slice(0, 12);
  return new Date(parseInt(hex, 16));
}
