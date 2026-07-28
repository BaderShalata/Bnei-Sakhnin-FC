import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { timingSafeEqual } from 'node:crypto';

/**
 * Password hashing.
 *
 * Argon2id, not bcrypt (docs/ARCHITECTURE.md §8.1). bcrypt is cheap to attack with GPUs
 * because it needs almost no memory; Argon2id is deliberately memory-hard, which is what
 * makes large-scale offline cracking expensive after a database leak.
 *
 * Parameters follow OWASP's current recommendation: 19 MiB, 2 iterations, parallelism 1.
 * They are stored inside the hash string, so raising them later does not invalidate
 * existing hashes — `needsRehash` detects old ones and they are upgraded transparently on
 * the user's next successful login.
 */
@Injectable()
export class PasswordService {
  private readonly options: argon2.Options = {
    type: argon2.argon2id,
    memoryCost: 19456, // 19 MiB
    timeCost: 2,
    parallelism: 1,
  };

  async hash(plaintext: string): Promise<string> {
    return argon2.hash(plaintext, this.options);
  }

  async verify(hash: string, plaintext: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plaintext);
    } catch {
      // A malformed hash must read as "wrong password", never as an error that
      // distinguishes this account from any other.
      return false;
    }
  }

  /** True when the stored hash used weaker parameters than we now require. */
  needsRehash(hash: string): boolean {
    try {
      return argon2.needsRehash(hash, this.options);
    } catch {
      return true;
    }
  }

  /**
   * Burn roughly the cost of a real verification.
   *
   * Called when no account exists for the supplied identifier. Without it, "no such user"
   * returns in about a millisecond while a real verification takes ~50ms, and that gap
   * alone lets an attacker enumerate which email addresses are registered — the response
   * body being identical does not help (threat T-02).
   */
  async burnTiming(): Promise<void> {
    await argon2.hash('timing-equalisation-dummy-input', this.options);
  }

  /** Constant-time comparison for non-password secrets such as token hashes. */
  static safeEquals(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }
}
