import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthProvider } from '@prisma/client';
import { X509Certificate } from 'node:crypto';

import { AppError, ErrorCode } from '@/shared/errors/error-codes';

/**
 * Where Google publishes the certificates Firebase signs ID tokens with: a JSON object of key
 * id to PEM certificate, served with a Cache-Control max-age saying how long it may be kept.
 */
export const FIREBASE_SIGNING_CERTIFICATES_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

/**
 * How far this server's clock may disagree with Google's before a token's times count
 * against it.
 *
 * With no allowance at all, a token used the moment it is minted is refused whenever this
 * server runs a fraction of a second behind Google: `iat` is in whole seconds, so it can name
 * a second this clock has not reached yet, and a supporter who has just signed in is told
 * their sign-in is invalid. A minute covers any clock an operator would call synchronised, and
 * on a token that lives for an hour the same minute past `exp` gives nobody anything worth
 * having.
 */
export const CLOCK_SKEW_SECONDS = 60;

/**
 * How long certificates are kept when Google's response carries no usable max-age. Short,
 * because it is a guess; not zero, because zero would send every sign-in to Google.
 */
const FALLBACK_KEY_TTL_MS = 5 * 60 * 1000;

/** How long a certificate fetch may take before social sign-in reports itself unavailable. */
const KEY_FETCH_TIMEOUT_MS = 5_000;

/** Firebase uids are at most 128 characters; a longer `sub` did not come from Firebase. */
const MAX_FIREBASE_UID_LENGTH = 128;

/** The shape Firebase stores phone numbers in, and the only one `users.phone` should hold. */
const E164 = /^\+[1-9]\d{6,14}$/;

/**
 * The sign-in providers this API accepts, and the AuthProvider each one becomes.
 *
 * Anything else Firebase can mint a token for — email and password, email link, phone,
 * anonymous, a custom token — is refused. None of them is a way in this platform offers, and
 * an anonymous Firebase user in particular proves nothing about anybody.
 */
const PROVIDERS = {
  'google.com': 'google',
  'apple.com': 'apple',
} as const satisfies Record<string, AuthProvider>;

export type SignInProvider = keyof typeof PROVIDERS;
export type SocialProvider = (typeof PROVIDERS)[SignInProvider];

/** Who a verified Firebase ID token says signed in, in the terms account resolution needs. */
export interface SocialIdentity {
  provider: SocialProvider;
  /** The provider's own stable id for the person: Google's subject, Apple's user identifier. */
  providerUserId: string;
  /** The Firebase user, which is what the legacy app's accounts are bridged by (ADR-005). */
  firebaseUid: string;
  /** The provider as Firebase names it, recorded on the identity so its origin stays legible. */
  signInProvider: SignInProvider;
  email: string | null;
  /** True only when the token says the provider verified `email`. Nothing less is trusted. */
  emailVerified: boolean;
  /** E.164, present only when the Firebase user has a phone number on it. */
  phoneNumber: string | null;
}

/** The claims read from a token. Every one is `unknown` until checked: the token is input. */
interface FirebaseClaims {
  aud?: unknown;
  sub?: unknown;
  iat?: unknown;
  exp?: unknown;
  auth_time?: unknown;
  email?: unknown;
  email_verified?: unknown;
  phone_number?: unknown;
  firebase?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSignInProvider(value: unknown): value is SignInProvider {
  return typeof value === 'string' && Object.hasOwn(PROVIDERS, value);
}

/**
 * A claim as a refusal reason may quote it, worked out without asking the claim anything.
 *
 * A claim is whatever JSON the token carried, and `String(value)` asks the value to describe
 * itself: an object whose `toString` is not a function makes it throw, and a refusal that
 * throws while giving its reason becomes a 500 instead of INVALID_SOCIAL_TOKEN. Only a string
 * is quoted, and only its start; anything else is named by its type and nothing of it is
 * repeated.
 */
function describeClaim(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value.slice(0, 40));
  if (value === undefined) return 'missing';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  return typeof value === 'object' ? 'an object' : `a ${typeof value}`;
}

/**
 * The seam between verifying a token and fetching the keys to verify it with.
 *
 * Production reads Google's published certificates. Tests hand in a key pair generated on the
 * spot, so the verification suite runs offline and proves the signature check against keys
 * nobody else holds.
 */
export abstract class FirebaseSigningKeys {
  /** The PEM public key for a token's `kid`, or undefined when Google publishes no such key. */
  abstract keyFor(kid: string): Promise<string | undefined>;
}

/** Google's certificates could not be had: an outage on the way to the keys, not a bad token. */
export class FirebaseKeysUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'FirebaseKeysUnavailableError';
  }
}

/** The one HTTP call the key cache makes, injectable so the cache can be tested offline. */
export type FetchCertificates = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<Response>;

/**
 * The `max-age` of a Cache-Control header, in seconds, or null when it has none.
 *
 * Exported for its own tests: a parser that quietly returns null is a cache that quietly
 * stops caching, and nothing else would notice.
 */
export function maxAgeSeconds(cacheControl: string | null): number | null {
  for (const directive of (cacheControl ?? '').split(',')) {
    const [name, value] = directive.split('=', 2).map((part) => part.trim());
    if (name?.toLowerCase() === 'max-age' && value !== undefined && /^\d+$/.test(value)) {
      return Number(value);
    }
  }
  return null;
}

/** The public key inside a PEM certificate, as SPKI PEM. Throws on anything that is not one. */
function publicKeyOf(certificate: string): string {
  return new X509Certificate(certificate).publicKey
    .export({ type: 'spki', format: 'pem' })
    .toString();
}

/**
 * Google's published certificates, kept exactly as long as Google says they may be.
 *
 * Google publishes each signing key well before it signs anything with it, so honouring
 * `Cache-Control: max-age` is the whole contract — it is what the Firebase Admin SDK does.
 * Two choices beyond that:
 *
 * - **An unknown `kid` is refused, not a reason to fetch again.** A key missing from a copy
 *   Google still calls fresh is not one Google signs with, and fetching on demand would let
 *   anyone make this server call Google once per request with an invented key id.
 * - **Concurrent misses share one fetch.** The cache expiring under match-day load would
 *   otherwise send every sign-in waiting at that moment to Google at once.
 *
 * Certificates are reduced to their public keys as they arrive, so a malformed one is found
 * here, once, rather than on every sign-in that names it.
 */
export class GoogleSigningKeys extends FirebaseSigningKeys {
  private readonly logger = new Logger(GoogleSigningKeys.name);
  private cache: { keys: ReadonlyMap<string, string>; expiresAt: number } | null = null;
  private inFlight: Promise<ReadonlyMap<string, string>> | null = null;

  constructor(
    private readonly fetchCertificates: FetchCertificates = (url, init) => fetch(url, init),
    private readonly now: () => number = Date.now,
  ) {
    super();
  }

  override async keyFor(kid: string): Promise<string | undefined> {
    const keys = await this.current();
    return keys.get(kid);
  }

  private current(): Promise<ReadonlyMap<string, string>> {
    if (this.cache && this.cache.expiresAt > this.now()) {
      return Promise.resolve(this.cache.keys);
    }
    // A failed fetch is not cached: the next sign-in tries again rather than inheriting an
    // outage that may already be over.
    this.inFlight ??= this.refresh().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async refresh(): Promise<ReadonlyMap<string, string>> {
    let response: Response;
    try {
      response = await this.fetchCertificates(FIREBASE_SIGNING_CERTIFICATES_URL, {
        signal: AbortSignal.timeout(KEY_FETCH_TIMEOUT_MS),
      });
    } catch (error) {
      throw new FirebaseKeysUnavailableError(
        'Google could not be reached for Firebase signing keys',
        { cause: error },
      );
    }
    if (!response.ok) {
      throw new FirebaseKeysUnavailableError(
        `Google answered ${response.status} for Firebase signing keys`,
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      throw new FirebaseKeysUnavailableError(
        'Google sent Firebase signing keys that are not JSON',
        { cause: error },
      );
    }

    const keys = new Map<string, string>();
    for (const [kid, certificate] of Object.entries(isRecord(body) ? body : {})) {
      try {
        if (typeof certificate !== 'string') throw new TypeError('not a PEM string');
        keys.set(kid, publicKeyOf(certificate));
      } catch {
        this.logger.warn(
          { kid },
          'Skipped a Firebase signing certificate that could not be read',
        );
      }
    }
    if (keys.size === 0) {
      throw new FirebaseKeysUnavailableError(
        'Google published no readable Firebase signing keys',
      );
    }

    // Zero or absent falls back to a short guess rather than to "fetch on every sign-in".
    const maxAge = maxAgeSeconds(response.headers.get('cache-control'));
    this.cache = {
      keys,
      expiresAt: this.now() + (maxAge ? maxAge * 1000 : FALLBACK_KEY_TTL_MS),
    };
    return keys;
  }
}

/**
 * Verifies Firebase ID tokens — the one credential `POST /auth/social` accepts.
 *
 * Google's checklist, in full
 * (https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library):
 * RS256 only; a `kid` Google currently publishes; a valid signature by that key; `aud` this
 * project and `iss` its securetoken issuer; `exp` in the future; `iat` and `auth_time` not; a
 * non-empty `sub`. Signature, audience, issuer and expiry go through jsonwebtoken, by way of
 * @nestjs/jwt — already how this API signs its own tokens, so nothing new is trusted. The rest
 * is checked here, because jsonwebtoken does not look at `iat` or `auth_time` at all, takes an
 * `aud` array that merely contains the project, and — checked, not assumed — **accepts a token
 * with no `exp`**, which is a token somebody could keep forever.
 *
 * Not firebase-admin: it brings a service-account credential, gRPC and a dependency tree
 * several times the size of this API, all to perform the dozen checks below.
 *
 * Every refusal is the same INVALID_SOCIAL_TOKEN, and the reason is logged instead. The one an
 * operator most needs to see — a wrong FIREBASE_PROJECT_ID failing every token on audience —
 * looks exactly like a forged token from the outside.
 */
export class FirebaseIdTokenVerifier {
  private readonly logger = new Logger(FirebaseIdTokenVerifier.name);

  /**
   * Its own instance, not IdentityModule's. JwtService prefers a module-level `secret` to a
   * per-call `publicKey` (read in its source, and confirmed), so a secret registered on the
   * module one day would silently stand in for Google's key and every social sign-in would
   * start failing.
   */
  private readonly jwt = new JwtService();

  constructor(
    private readonly keys: FirebaseSigningKeys,
    private readonly projectId: string | undefined,
    private readonly now: () => number = Date.now,
  ) {}

  async verify(idToken: string): Promise<SocialIdentity> {
    const projectId = this.projectId;
    if (!projectId) {
      throw new AppError(
        ErrorCode.SOCIAL_SIGN_IN_UNAVAILABLE,
        'Signing in with Google or Apple is not set up on this server. Use your email address.',
      );
    }

    const header = this.headerOf(idToken);
    if (header.alg !== 'RS256') throw this.invalid('algorithm is not RS256');
    if (typeof header.kid !== 'string' || header.kid === '') throw this.invalid('no key id');

    const key = await this.publicKeyFor(header.kid);
    if (!key) throw this.invalid('key id is not one Google currently publishes');

    const nowSeconds = Math.floor(this.now() / 1000);
    const claims = await this.signedClaims(idToken, key, projectId, nowSeconds);

    // jsonwebtoken passes an `aud` that is an array merely containing the project id. Firebase
    // only ever mints the project id itself, and a token addressed to this project and to
    // somebody else besides was not made for this project alone.
    if (claims.aud !== projectId) throw this.invalid('audience is not exactly this project');
    if (typeof claims.exp !== 'number') throw this.invalid('no expiry');
    if (typeof claims.iat !== 'number' || claims.iat > nowSeconds + CLOCK_SKEW_SECONDS) {
      throw this.invalid('issued-at time missing or in the future');
    }
    if (
      typeof claims.auth_time !== 'number' ||
      claims.auth_time > nowSeconds + CLOCK_SKEW_SECONDS
    ) {
      throw this.invalid('auth_time missing or in the future');
    }
    const firebaseUid = claims.sub;
    if (
      typeof firebaseUid !== 'string' ||
      firebaseUid === '' ||
      firebaseUid.length > MAX_FIREBASE_UID_LENGTH
    ) {
      throw this.invalid('no usable subject');
    }

    const firebase = isRecord(claims.firebase) ? claims.firebase : {};
    const signInProvider = firebase.sign_in_provider;
    if (!isSignInProvider(signInProvider)) {
      throw this.invalid(
        `sign-in provider is not one this API accepts: ${describeClaim(signInProvider)}`,
      );
    }
    const identities = isRecord(firebase.identities) ? firebase.identities : {};
    const linked = identities[signInProvider];
    const providerUserId: unknown = Array.isArray(linked) ? linked[0] : undefined;
    if (typeof providerUserId !== 'string' || providerUserId === '') {
      throw this.invalid(`no ${signInProvider} identity in the token`);
    }

    const email =
      typeof claims.email === 'string' && claims.email !== '' ? claims.email : null;
    const phone = claims.phone_number;
    return {
      provider: PROVIDERS[signInProvider],
      providerUserId,
      firebaseUid,
      signInProvider,
      email,
      emailVerified: email !== null && claims.email_verified === true,
      phoneNumber: typeof phone === 'string' && E164.test(phone) ? phone : null,
    };
  }

  /** The token's header, or a refusal when the token is not a JWT at all. */
  private headerOf(idToken: string): Record<string, unknown> {
    let decoded: unknown = null;
    try {
      decoded = this.jwt.decode(idToken, { complete: true });
    } catch {
      // jsonwebtoken throws, rather than returning null, for some malformed payloads.
    }
    if (!isRecord(decoded) || !isRecord(decoded.header)) throw this.invalid('not a JWT');
    return decoded.header;
  }

  private async publicKeyFor(kid: string): Promise<string | undefined> {
    try {
      return await this.keys.keyFor(kid);
    } catch (error) {
      if (!(error instanceof FirebaseKeysUnavailableError)) throw error;
      this.logger.error({ err: error }, 'Firebase signing keys are unavailable');
      // Not INVALID_SOCIAL_TOKEN: the token may be perfectly good, and telling a supporter
      // their sign-in was invalid because Google's key server blinked would be untrue.
      throw AppError.unavailable(
        'Sign-in with Google or Apple could not be checked just now. Try again shortly, or use your email address.',
      );
    }
  }

  /** Signature, algorithm, audience, issuer and expiry, all in one call to jsonwebtoken. */
  private async signedClaims(
    idToken: string,
    key: string,
    projectId: string,
    nowSeconds: number,
  ): Promise<FirebaseClaims> {
    try {
      return await this.jwt.verifyAsync<FirebaseClaims>(idToken, {
        publicKey: key,
        algorithms: ['RS256'],
        audience: projectId,
        issuer: `https://securetoken.google.com/${projectId}`,
        clockTimestamp: nowSeconds,
        clockTolerance: CLOCK_SKEW_SECONDS,
      });
    } catch (error) {
      // jsonwebtoken's messages name the check that failed ("jwt audience invalid", "invalid
      // signature") and never repeat the token, so they are safe to log as they are.
      throw this.invalid(error instanceof Error ? error.message : 'signature did not verify');
    }
  }

  /** One answer for every reason a token fails. The reason goes to the log. */
  private invalid(reason: string): AppError {
    this.logger.warn({ reason }, 'Refused a Firebase ID token');
    return new AppError(
      ErrorCode.INVALID_SOCIAL_TOKEN,
      'That sign-in could not be verified. Sign in with Google or Apple again.',
    );
  }
}
