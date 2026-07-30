import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
} from 'node:crypto';

/**
 * What a QR code actually carries.
 *
 * **Never a database identifier.** A row id in a QR is an invitation to enumerate — print a
 * few, increment, and you have somebody else's ticket. This is a signed statement instead:
 * an opaque nonce, which match it is for, and when it stops being valid.
 *
 * Ed25519 rather than an HMAC, because the scanner has to verify without being able to
 * mint. A shared secret would mean a scanner lost at a stadium can issue tickets; a public
 * key means it can only check them. ARCHITECTURE §7.3.
 */
export interface TicketTokenClaims {
  /** The ticket's nonce, not its id. */
  n: string;
  /** Which match, so a token cannot be presented at a different gate on a different night. */
  m: string;
  /** Expiry, seconds since the epoch. */
  e: number;
  /** Key id, so keys can rotate without invalidating every ticket already printed. */
  k: string;
}

const b64 = (buf: Buffer): string => buf.toString('base64url');

/**
 * Signs and verifies ticket tokens.
 *
 * The private key never leaves the API. Scanners are given the public half and a key id, and
 * a revoked scanner loses nothing an attacker could use.
 */
export class TicketTokenService {
  constructor(
    private readonly keyId: string,
    private readonly privateKeyPem: string,
    private readonly publicKeyPem: string,
  ) {}

  /** For local development and tests. Production supplies a key from the secret manager. */
  static generate(keyId = 'dev-1'): TicketTokenService {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    return new TicketTokenService(
      keyId,
      privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    );
  }

  get publicKey(): string {
    return this.publicKeyPem;
  }

  issue(nonce: string, matchId: string, expiresAt: Date): string {
    const claims: TicketTokenClaims = {
      n: nonce,
      m: matchId,
      e: Math.floor(expiresAt.getTime() / 1000),
      k: this.keyId,
    };
    const payload = b64(Buffer.from(JSON.stringify(claims)));
    const signature = b64(
      sign(null, Buffer.from(payload), createPrivateKey(this.privateKeyPem)),
    );
    return `${payload}.${signature}`;
  }

  /**
   * Returns the claims only if the signature holds and the token has not expired.
   *
   * Null for every failure rather than a reason. A gate scanner showing "bad signature"
   * against "expired" tells whoever is holding a forgery which part to work on next.
   */
  verify(token: string, now = new Date()): TicketTokenClaims | null {
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return null;

    let ok = false;
    try {
      ok = verify(
        null,
        Buffer.from(payload),
        createPublicKey(this.publicKeyPem),
        Buffer.from(signature, 'base64url'),
      );
    } catch {
      // A malformed signature throws rather than returning false. Same answer either way.
      return null;
    }
    if (!ok) return null;

    try {
      const claims = JSON.parse(
        Buffer.from(payload, 'base64url').toString(),
      ) as Partial<TicketTokenClaims>;
      if (
        typeof claims.n !== 'string' ||
        typeof claims.m !== 'string' ||
        typeof claims.e !== 'number' ||
        typeof claims.k !== 'string'
      ) {
        return null;
      }
      // Checked after the signature, deliberately: an expired token is only worth
      // discussing once we know we issued it.
      if (claims.e * 1000 <= now.getTime()) return null;
      return claims as TicketTokenClaims;
    } catch {
      return null;
    }
  }
}
