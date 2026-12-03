import { Logger } from '@nestjs/common';
import { createHmac, generateKeyPairSync, sign, X509Certificate } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { AppError, ErrorCode } from '@/shared/errors/error-codes';
import {
  CLOCK_SKEW_SECONDS,
  FIREBASE_SIGNING_CERTIFICATES_URL,
  FirebaseIdTokenVerifier,
  FirebaseKeysUnavailableError,
  FirebaseSigningKeys,
  GoogleSigningKeys,
  maxAgeSeconds,
  type FetchCertificates,
} from './firebase-id-token';

/**
 * Firebase ID token verification — the only thing standing between a forged token and a
 * session on somebody else's account.
 *
 * Every token here is signed with an RSA key pair generated when the suite starts, so the
 * signature checks are proved offline against keys that exist nowhere else, and every time is
 * measured against a fixed clock so each boundary is exact rather than "roughly now".
 *
 * The cases follow Google's checklist for verifying these tokens without the Admin SDK, plus
 * the two holes found while building this: jsonwebtoken accepts a token with **no `exp` at
 * all**, and does not look at `iat` or `auth_time`.
 */

const PROJECT = 'sakhnin-test';
const NOW = 1_795_000_000;
const KID = 'published-key';

const signing = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PUBLIC_PEM = signing.publicKey.export({ type: 'spki', format: 'pem' }).toString();

/** Google's key server, as far as these tests need one: one published key. */
class LocalKeys extends FirebaseSigningKeys {
  calls = 0;

  override keyFor(kid: string): Promise<string | undefined> {
    this.calls += 1;
    return Promise.resolve(kid === KID ? PUBLIC_PEM : undefined);
  }
}

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** The claims of a genuine Google sign-in, as Firebase mints them. */
function claims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    auth_time: NOW - 30,
    user_id: 'firebase-uid-1',
    sub: 'firebase-uid-1',
    iat: NOW - 10,
    exp: NOW + 3590,
    email: 'fan@example.test',
    email_verified: true,
    firebase: {
      identities: { 'google.com': ['109876543210'], email: ['fan@example.test'] },
      sign_in_provider: 'google.com',
    },
    ...overrides,
  };
}

function without(source: Record<string, unknown>, key: string): Record<string, unknown> {
  const copy = { ...source };
  delete copy[key];
  return copy;
}

/** A token signed the way Firebase signs one: RS256 over `header.payload`, naming its key. */
function token(
  payload: Record<string, unknown>,
  {
    header = {},
    key = signing.privateKey,
  }: { header?: object; key?: typeof signing.privateKey } = {},
): string {
  const data = `${b64({ alg: 'RS256', kid: KID, typ: 'JWT', ...header })}.${b64(payload)}`;
  return `${data}.${sign('sha256', Buffer.from(data), key).toString('base64url')}`;
}

function verifier(keys: FirebaseSigningKeys = new LocalKeys()) {
  return new FirebaseIdTokenVerifier(keys, PROJECT, () => NOW * 1000);
}

async function refusal(attempt: Promise<unknown>): Promise<AppError> {
  const outcome = await attempt.then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(outcome).toBeInstanceOf(AppError);
  return outcome as AppError;
}

/** Refusals log their reason here. Most tests read the outcome; a few read the reason too. */
let warnings: MockInstance<Logger['warn']>;

beforeEach(() => {
  warnings = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a genuine token', () => {
  it('verifies, and says who signed in with Google', async () => {
    await expect(verifier().verify(token(claims()))).resolves.toEqual({
      provider: 'google',
      providerUserId: '109876543210',
      firebaseUid: 'firebase-uid-1',
      signInProvider: 'google.com',
      email: 'fan@example.test',
      emailVerified: true,
      phoneNumber: null,
    });
  });

  it('verifies an Apple sign-in, private-relay address and all', async () => {
    // The relay address is the only one a supporter who chose "Hide My Email" will ever
    // share, and Apple vouches for it like any other.
    const relay = 'k7x2m9q4rt@privaterelay.appleid.com';
    const apple = claims({
      email: relay,
      firebase: {
        identities: { 'apple.com': ['001234.0a1b2c3d4e5f.0123'], email: [relay] },
        sign_in_provider: 'apple.com',
      },
    });

    await expect(verifier().verify(token(apple))).resolves.toMatchObject({
      provider: 'apple',
      providerUserId: '001234.0a1b2c3d4e5f.0123',
      signInProvider: 'apple.com',
      email: relay,
      emailVerified: true,
    });
  });

  it('reports an address the provider has not verified as unverified', async () => {
    const identity = await verifier().verify(token(claims({ email_verified: false })));
    expect(identity.emailVerified).toBe(false);
  });

  it('counts email_verified only when it is the boolean true', async () => {
    // A string "true" is not what Firebase sends, so it is not something to be generous about.
    const identity = await verifier().verify(token(claims({ email_verified: 'true' })));
    expect(identity.emailVerified).toBe(false);
  });

  it('carries a phone number only in the E.164 shape Firebase stores', async () => {
    await expect(
      verifier().verify(token(claims({ phone_number: '+972501234567' }))),
    ).resolves.toMatchObject({ phoneNumber: '+972501234567' });
    await expect(
      verifier().verify(token(claims({ phone_number: '050-123-4567' }))),
    ).resolves.toMatchObject({ phoneNumber: null });
  });

  it('allows for a clock running slightly behind Google’s', async () => {
    // Used the instant it is minted, a token's `iat` can name a second this server has not
    // reached yet. Refusing it would tell somebody who has just signed in that they did not.
    const ahead = NOW + CLOCK_SKEW_SECONDS - 1;
    await expect(
      verifier().verify(token(claims({ iat: ahead, auth_time: ahead }))),
    ).resolves.toMatchObject({ firebaseUid: 'firebase-uid-1' });
  });
});

describe('a token that must be refused', () => {
  const cases: [string, () => string][] = [
    [
      'made for another Firebase project (audience)',
      () => token(claims({ aud: 'not-sakhnin' })),
    ],
    // jsonwebtoken accepts both of these, because each array contains the project id.
    [
      'addressed to this project and another one as well',
      () => token(claims({ aud: [PROJECT, 'not-sakhnin'] })),
    ],
    ['addressed to this project, but as an array', () => token(claims({ aud: [PROJECT] }))],
    [
      'issued by another project (issuer)',
      () => token(claims({ iss: 'https://securetoken.google.com/not-sakhnin' })),
    ],
    [
      'issued by anybody other than securetoken',
      () => token(claims({ iss: 'https://evil.test' })),
    ],
    ['expired', () => token(claims({ iat: NOW - 7200, exp: NOW - CLOCK_SKEW_SECONDS - 1 }))],
    ['issued in the future', () => token(claims({ iat: NOW + CLOCK_SKEW_SECONDS + 1 }))],
    [
      'claiming a sign-in in the future',
      () => token(claims({ auth_time: NOW + CLOCK_SKEW_SECONDS + 1 })),
    ],
    // jsonwebtoken on its own accepts this one — checked, which is why the verifier does not
    // leave expiry to it.
    ['with no expiry at all', () => token(without(claims(), 'exp'))],
    ['with no issued-at time', () => token(without(claims(), 'iat'))],
    ['with no auth_time', () => token(without(claims(), 'auth_time'))],
    ['signed by somebody else’s key', () => token(claims(), { key: stranger.privateKey })],
    [
      'genuine, with its payload edited afterwards',
      () => {
        const [header, , signature] = token(claims()).split('.');
        return `${header}.${b64(claims({ sub: 'somebody-else' }))}.${signature}`;
      },
    ],
    [
      'naming a key Google does not publish',
      () => token(claims(), { header: { kid: 'retired-key' } }),
    ],
    ['naming no key at all', () => token(claims(), { header: { kid: undefined } })],
    ['with an empty subject', () => token(claims({ sub: '' }))],
    [
      'with a subject longer than any Firebase uid',
      () => token(claims({ sub: 'u'.repeat(129) })),
    ],
    ['not a JWT', () => 'not-a-jwt'],
    ['three segments of nonsense', () => 'aaa.bbb.ccc'],
    ['unsigned (alg none)', () => `${b64({ alg: 'none', kid: KID })}.${b64(claims())}.`],
    [
      'HMAC-signed with the public key as the secret — the algorithm-confusion attack',
      () => {
        const data = `${b64({ alg: 'HS256', kid: KID, typ: 'JWT' })}.${b64(claims())}`;
        return `${data}.${createHmac('sha256', PUBLIC_PEM).update(data).digest('base64url')}`;
      },
    ],
  ];

  it.each(cases)('%s', async (_name, make) => {
    const error = await refusal(verifier().verify(make()));
    expect(error.code).toBe(ErrorCode.INVALID_SOCIAL_TOKEN);
    expect(error.status).toBe(401);
  });

  it('refuses an audience array itself, after jsonwebtoken has let it through', async () => {
    await refusal(verifier().verify(token(claims({ aud: [PROJECT] }))));

    // The reason proves which check refused it: the signature and audience checks passed.
    expect(warnings).toHaveBeenCalledWith(
      { reason: 'audience is not exactly this project' },
      'Refused a Firebase ID token',
    );
  });
});

describe('sign-in providers', () => {
  it.each([
    'password',
    'anonymous',
    'phone',
    'custom',
    'emailLink',
    'facebook.com',
    'github.com',
  ])('refuses a %s sign-in', async (provider) => {
    // ADR-015 dropped Facebook; the rest are Firebase sign-in methods this platform does not
    // offer. An anonymous Firebase user in particular proves nothing about anybody.
    const minted = token(
      claims({
        firebase: { identities: { [provider]: ['someone'] }, sign_in_provider: provider },
      }),
    );
    const error = await refusal(verifier().verify(minted));
    expect(error.code).toBe(ErrorCode.INVALID_SOCIAL_TOKEN);
  });

  it('refuses a Google sign-in that carries no Google identity', async () => {
    const minted = token(
      claims({
        firebase: {
          identities: { email: ['fan@example.test'] },
          sign_in_provider: 'google.com',
        },
      }),
    );
    expect((await refusal(verifier().verify(minted))).code).toBe(
      ErrorCode.INVALID_SOCIAL_TOKEN,
    );
  });

  it('refuses a token with no firebase claim at all', async () => {
    const minted = token(without(claims(), 'firebase'));
    expect((await refusal(verifier().verify(minted))).code).toBe(
      ErrorCode.INVALID_SOCIAL_TOKEN,
    );
    expect(warnings).toHaveBeenCalledWith(
      { reason: 'sign-in provider is not one this API accepts: missing' },
      'Refused a Firebase ID token',
    );
  });

  it.each([
    // `String()` threw on both of the first two, so explaining the refusal was itself a 500.
    ['an object whose toString is not a function', { toString: 1 }, 'an object'],
    [
      'an object with nothing callable to convert it',
      { toString: {}, valueOf: {} },
      'an object',
    ],
    ['an array naming an accepted provider', ['google.com'], 'an array'],
    ['a number', 42, 'a number'],
    ['a boolean', true, 'a boolean'],
    ['null', null, 'null'],
    [
      'a string, quoted and cut short',
      `password${'x'.repeat(60)}`,
      `"password${'x'.repeat(32)}"`,
    ],
  ])(
    'refuses a sign-in provider that is %s, and still says why',
    async (_name, provider, described) => {
      const minted = token(
        claims({
          firebase: {
            identities: { 'google.com': ['109876543210'] },
            sign_in_provider: provider,
          },
        }),
      );

      const error = await refusal(verifier().verify(minted));

      expect(error.code).toBe(ErrorCode.INVALID_SOCIAL_TOKEN);
      expect(error.status).toBe(401);
      expect(warnings).toHaveBeenCalledWith(
        { reason: `sign-in provider is not one this API accepts: ${described}` },
        'Refused a Firebase ID token',
      );
    },
  );
});

describe('configuration and outages', () => {
  it('answers SOCIAL_SIGN_IN_UNAVAILABLE when no project is configured, before any work', async () => {
    const keys = new LocalKeys();
    // Built directly: FIREBASE_PROJECT_ID unset reaches the verifier as undefined.
    const unconfigured = new FirebaseIdTokenVerifier(keys, undefined, () => NOW * 1000);

    const error = await refusal(unconfigured.verify(token(claims())));

    expect(error.code).toBe(ErrorCode.SOCIAL_SIGN_IN_UNAVAILABLE);
    expect(error.status).toBe(503);
    // Not a 500, and not a call to Google on behalf of a feature that is switched off.
    expect(keys.calls).toBe(0);
  });

  it('reports Google being unreachable as an outage, not as a bad token', async () => {
    // Telling a supporter their sign-in was invalid because Google's key server blinked would
    // be untrue, and would send them round the provider's flow again for nothing.
    class Unreachable extends FirebaseSigningKeys {
      override keyFor(): Promise<string | undefined> {
        return Promise.reject(new FirebaseKeysUnavailableError('connect ETIMEDOUT'));
      }
    }

    const error = await refusal(verifier(new Unreachable()).verify(token(claims())));

    expect(error.code).toBe(ErrorCode.SERVICE_UNAVAILABLE);
    expect(error.status).toBe(503);
  });
});

/**
 * A self-signed certificate made for these tests with openssl (CN=sakhnin-firebase-test). Its
 * private key was discarded: all that matters here is that a certificate in the form Google
 * publishes becomes the public key the verifier is handed.
 */
const CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIDIzCCAgugAwIBAgIUIt896yFjQT9dhhPMBCsoA8efe8IwDQYJKoZIhvcNAQEL
BQAwIDEeMBwGA1UEAwwVc2FraG5pbi1maXJlYmFzZS10ZXN0MCAXDTI2MTEyOTIx
NTIwMFoYDzIxMjYxMTA1MjE1MjAwWjAgMR4wHAYDVQQDDBVzYWtobmluLWZpcmVi
YXNlLXRlc3QwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQDqmhAH/eo2
UoOPoU0plmMufJtIE2/p5q3GkE+rAcQ4quSa0LbXLgzmUpbRf7To2uIBrNL8QYY/
egXNVScgYG4oxOWbD5RLSXSSuniFbXk4eY6VESQmmZ2t7ptRNoo25nqXn5i/eiKt
PH3ax8YFQT5xSekXC/Tenjq9ir51FzzhJkAMPRbcqoOKYapoYGieo+UE/qeWWbHY
RTq/EYrU6CSalgfTYWFLoWuSDB2gqKxpC9CI4wy0LwETNQ7VM9y6NMRdHdXJyAoI
dkEhVDAyxGnPxC23avRZWrGPMCwNu9M9RiVKzoVTUFeILbnws1o9fanJfPz1wc5j
nu7mXe7lzAr3AgMBAAGjUzBRMB0GA1UdDgQWBBRbBWsRGJmEDJQJmVmzkbcurZWy
AzAfBgNVHSMEGDAWgBRbBWsRGJmEDJQJmVmzkbcurZWyAzAPBgNVHRMBAf8EBTAD
AQH/MA0GCSqGSIb3DQEBCwUAA4IBAQAYwGAeqCSAWux23yrrNc9yzJhduCgOzgtW
X5t1PrsZ7eA/z5lqP4dmIa5JWfrvaU0aLoZr7/2i/0cPpDqYZU+b5Tau3UIM2OXd
7TCeTG1MkvEWnAlYze4xXqvi3JFcN8lWuYjUGkGSeOZz4WbNwRMgFWftIKo7NdEa
WAdwFxclXIbDtQswOYIvVszGloBHyZRddhzzQ7gCALLiaZDE1uPTdBE6zfvqUgRL
Rl0gHYdgikFV3Nj/Ohi2Rj5ufZD1KHjBhWp/KPBMjb1S76CXyd1AS2V9pkrpmfZn
xgOvrRliusZiWOaV7/uw3W2jrt/+2JkDD5wMEpqm5BvUQ1/VNDcW
-----END CERTIFICATE-----
`;

const CERTIFICATE_KEY = new X509Certificate(CERTIFICATE).publicKey
  .export({ type: 'spki', format: 'pem' })
  .toString();

/** The header Google actually sends, read off the live endpoint while building this. */
const GOOGLE_CACHE_CONTROL = 'public, max-age=21190, must-revalidate, no-transform';

function published(
  body: unknown = { 'kid-a': CERTIFICATE },
  cacheControl: string | null = GOOGLE_CACHE_CONTROL,
): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: cacheControl ? { 'cache-control': cacheControl } : {},
  });
}

/** A stand-in for Google that answers from a script and counts what it was asked. */
function google(...answers: (() => Promise<Response>)[]) {
  const urls: string[] = [];
  const fetchCertificates: FetchCertificates = (url) => {
    urls.push(url);
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    return answer ? answer() : Promise.reject(new Error('no scripted answer'));
  };
  return { fetchCertificates, urls };
}

describe('Google’s signing keys', () => {
  let clock: number;
  const now = () => clock;

  beforeEach(() => {
    clock = NOW * 1000;
  });

  it('turns a published certificate into the public key the verifier needs', async () => {
    const server = google(() => Promise.resolve(published()));
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await expect(keys.keyFor('kid-a')).resolves.toBe(CERTIFICATE_KEY);
    expect(server.urls).toEqual([FIREBASE_SIGNING_CERTIFICATES_URL]);
  });

  it('keeps them exactly as long as Cache-Control max-age allows', async () => {
    const server = google(() => Promise.resolve(published()));
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await keys.keyFor('kid-a');
    clock += 21_189_000;
    await keys.keyFor('kid-a');
    expect(server.urls).toHaveLength(1);

    clock += 1_000;
    await keys.keyFor('kid-a');
    expect(server.urls).toHaveLength(2);
  });

  it('shares one fetch between sign-ins that arrive together', async () => {
    // The cache expiring under match-day load must not become one Google request per sign-in.
    const server = google(() => Promise.resolve(published()));
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await Promise.all([keys.keyFor('kid-a'), keys.keyFor('kid-a'), keys.keyFor('kid-b')]);

    expect(server.urls).toHaveLength(1);
  });

  it('answers an unknown key id from the cache instead of asking Google again', async () => {
    // Otherwise any made-up `kid` would be a way to make this server call Google on demand.
    const server = google(() => Promise.resolve(published()));
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await expect(keys.keyFor('invented')).resolves.toBeUndefined();
    await expect(keys.keyFor('invented-again')).resolves.toBeUndefined();

    expect(server.urls).toHaveLength(1);
  });

  it('keeps a short cache when Google sends no max-age, rather than none', async () => {
    const server = google(() => Promise.resolve(published(undefined, null)));
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await keys.keyFor('kid-a');
    clock += 4 * 60_000;
    await keys.keyFor('kid-a');
    expect(server.urls).toHaveLength(1);

    clock += 2 * 60_000;
    await keys.keyFor('kid-a');
    expect(server.urls).toHaveLength(2);
  });

  it('skips a certificate it cannot read and keeps the ones it can', async () => {
    const server = google(() =>
      Promise.resolve(published({ 'kid-a': CERTIFICATE, 'kid-b': 'not a certificate' })),
    );
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await expect(keys.keyFor('kid-a')).resolves.toBe(CERTIFICATE_KEY);
    await expect(keys.keyFor('kid-b')).resolves.toBeUndefined();
  });

  it.each([
    ['Google cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
    [
      'Google answers with an error',
      () => Promise.resolve(new Response('busy', { status: 503 })),
    ],
    ['the body is not JSON', () => Promise.resolve(new Response('<html>', { status: 200 }))],
    ['the body is not an object of certificates', () => Promise.resolve(published(['x']))],
    [
      'no certificate in it can be read',
      () => Promise.resolve(published({ 'kid-a': 'nope' })),
    ],
  ])('reports an outage when %s', async (_name, answer) => {
    const keys = new GoogleSigningKeys(google(answer).fetchCertificates, now);

    await expect(keys.keyFor('kid-a')).rejects.toBeInstanceOf(FirebaseKeysUnavailableError);
  });

  it('does not remember a failure', async () => {
    // The next sign-in should find out whether Google is back, not inherit the outage.
    const server = google(
      () => Promise.reject(new TypeError('fetch failed')),
      () => Promise.resolve(published()),
    );
    const keys = new GoogleSigningKeys(server.fetchCertificates, now);

    await expect(keys.keyFor('kid-a')).rejects.toBeInstanceOf(FirebaseKeysUnavailableError);
    await expect(keys.keyFor('kid-a')).resolves.toBe(CERTIFICATE_KEY);
  });
});

describe('maxAgeSeconds', () => {
  it('reads the directive out of the header Google sends', () => {
    expect(maxAgeSeconds(GOOGLE_CACHE_CONTROL)).toBe(21190);
  });

  it('is not fooled by case or spacing', () => {
    expect(maxAgeSeconds('Public, MAX-AGE = 60')).toBe(60);
  });

  it('is null when there is no usable max-age', () => {
    expect(maxAgeSeconds(null)).toBeNull();
    expect(maxAgeSeconds('no-cache')).toBeNull();
    // A shared-cache directive is not this one, however similar the name.
    expect(maxAgeSeconds('s-maxage=600')).toBeNull();
    expect(maxAgeSeconds('max-age=soon')).toBeNull();
    expect(maxAgeSeconds('max-age=')).toBeNull();
  });
});
