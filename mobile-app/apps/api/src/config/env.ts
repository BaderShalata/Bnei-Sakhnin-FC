import { z } from 'zod';

/**
 * Environment schema.
 *
 * This is validated once, at boot, before the application starts listening. A missing or
 * malformed variable is a startup crash with a readable message — not a 500 at 3 a.m. on
 * match day when some rarely-taken code path finally reads it.
 *
 * Rules for adding a variable here:
 *   - No default that would be unsafe in production. `JWT_SECRET` has no default at all;
 *     a development fallback would eventually ship.
 *   - Secrets are validated for shape (length, format), never logged, and never given a
 *     placeholder value that looks real.
 *   - If production needs it, add it to the `superRefine` block below so a production boot
 *     fails loudly rather than running degraded.
 */

const NodeEnv = z.enum(['development', 'test', 'staging', 'production']);

/**
 * Whether a secret is still the one published in `.env.example`.
 *
 * The placeholder was 55 characters, so it satisfied both the 32-character development
 * minimum and the 48-character production one. A deployment that copied the example and
 * forgot the one step the README asks for would boot happily, signing every access token
 * with a secret anyone who can read this repository already has — enough to forge a token
 * for any account, including a super administrator.
 *
 * Length is not the property that matters. This file's own header says secrets are "never
 * given a placeholder value that looks real"; the placeholder does not look real, and that
 * turned out to be no protection at all, because nothing was checking.
 *
 * Rejected in every environment, not only production. A shared development secret is how a
 * token minted against one environment turns out to work against another.
 */
function isPlaceholder(value: string): boolean {
  const v = value.toLowerCase();
  return v.includes('replace-me') || v.includes('changeme') || v.includes('your-secret');
}

/**
 * Whether a setting points at the machine it is running on.
 *
 * In production that means a service that is not there — and each one fails differently.
 * A database or Redis pointed at loopback refuses to connect and the process dies loudly,
 * which is survivable. **SMTP is the dangerous one:** with `SMTP_HOST` left at mailpit's
 * address, every verification and password-reset message goes to a mail catcher that is
 * not running, supporters register and never hear back, and nothing anywhere reports an
 * error.
 *
 * Accepts either a URL or a bare hostname, because `SMTP_HOST` is a hostname and the rest
 * are URLs.
 *
 * This replaces a substring test for the word "localhost" on DATABASE_URL alone, which
 * `postgresql://u:p@127.0.0.1:5432/x` walked straight past — verified before it was
 * changed.
 */
function pointsAtThisMachine(value: string): boolean {
  const host = value.includes('://')
    ? URL.canParse(value)
      ? new URL(value).hostname
      : ''
    : value;
  const bare = host.replace(/^\[|\]$/g, '').toLowerCase();
  return ['localhost', '127.0.0.1', '::1', '0.0.0.0', '10.0.2.2'].includes(bare);
}

/**
 * The object-storage credentials published in `.env.example` for the local Silo server.
 *
 * Guarded for the same reason as the JWT placeholder: they are in the repository, so a
 * deployment that copied the example and changed only the endpoint would authenticate to
 * real storage with credentials anyone can read.
 */
const LOCAL_STACK_S3 = ['sakhnin_local', 'sakhnin_local_dev'];

/**
 * A boolean from an environment variable, read the way a person means it.
 *
 * Zod's coercion applies JavaScript truthiness to the string, so "false" is true, and so
 * are "0", "no" and "off" — only the empty string is false. Two settings here used it and
 * both failed in the dangerous direction:
 *
 *   - `CONTENT_IMPORTER_ENABLED=false` **enabled** the importer that
 *     docs/EXISTING_WEBSITE_RELATIONSHIP.md §6 says must never run — and in production it
 *     instead refused to boot, blaming the operator for writing the correct value.
 *   - `S3_FORCE_PATH_STYLE=false`, which is what real AWS S3 needs as opposed to the local
 *     Silo, left path style on and would have produced broken URLs on the day of a deploy.
 *
 * An unrecognised value is rejected rather than guessed. Falling back to a default is how
 * a typo silently becomes a setting nobody chose.
 */
const envBoolean = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined || raw === '') return defaultValue;
      const v = raw.trim().toLowerCase();
      if (['true', '1', 'yes', 'on'].includes(v)) return true;
      if (['false', '0', 'no', 'off'].includes(v)) return false;
      ctx.addIssue({
        code: 'custom',
        message: `Expected a boolean (true/false), got "${raw}"`,
      });
      return z.NEVER;
    });

/** An empty or blank value counts as unset, which is how `.env.example` ships optional ones. */
const blankAsUnset = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

export const envSchema = z
  .object({
    NODE_ENV: NodeEnv.default('development'),
    PORT: z.coerce.number().int().positive().default(3000),

    /** Public origin of this API, used to build absolute URLs (wallet passes, emails). */
    API_PUBLIC_URL: z.url().default('http://localhost:3000'),

    /**
     * Where the supporter-facing app lives.
     *
     * Used for links a person is meant to *open*, not endpoints a client is meant to call —
     * currently the password reset. Separate from API_PUBLIC_URL because a password form
     * served by the API would be a second place that renders a password field, and a second
     * thing to keep out of a phishing kit.
     *
     * Defaults to the API origin so local development works out of the box; production is
     * checked below, because a reset link pointing at the API in production would land a
     * supporter on a 404 at the worst possible moment.
     */
    APP_PUBLIC_URL: z.url().default('http://localhost:3000'),

    /** Comma-separated allowed origins for CORS. Never `*` in production. */
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3001')
      .transform((v) =>
        v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),

    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),

    /**
     * Signing secret for access tokens.
     *
     * No default, by design. 32 bytes minimum — short secrets are brute-forceable, and a
     * JWT signing key is the credential that gates every authenticated request.
     */
    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must be at least 32 characters')
      .refine((v) => !isPlaceholder(v), {
        message:
          'JWT_SECRET is still the placeholder from .env.example. Generate one: openssl rand -base64 48',
      }),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),

    /**
     * The Firebase project whose ID tokens `POST /auth/social` accepts.
     *
     * Firebase Auth survives only as the upstream identity provider for Google and Apple
     * sign-in (ADR-005): the app signs in with Firebase, and the API exchanges that Firebase
     * ID token once for its own tokens. The project id is the audience such a token must
     * name and half of the issuer it must come from, so verification cannot happen without
     * it.
     *
     * Optional, in production too. Without it the endpoint answers SOCIAL_SIGN_IN_UNAVAILABLE
     * and email sign-in carries on — a provider that is not set up yet is a feature switched
     * off, not a reason to refuse to boot. An empty value counts as unset, because that is
     * how `.env.example` ships it.
     *
     * Checked for shape, because the likely mistakes are the project *number* or a pasted
     * URL, and either one would fail every token on an audience mismatch that only the logs
     * would show.
     */
    FIREBASE_PROJECT_ID: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => v === undefined || /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(v), {
        message:
          'FIREBASE_PROJECT_ID must be a Firebase project id such as "sakhnin-fc" (Project settings → General) — not the project number or a URL',
      }),

    /**
     * API-Football (api-sports.io), the live match data provider.
     *
     * **Only this process calls it.** The feed fetches once and stores the result, and every
     * app, browser and admin session reads it from this API. The club's first app called the
     * provider from each phone, so the daily request quota shrank with every supporter who
     * opened it, and the key shipped inside the app for anyone to extract.
     *
     * Optional, in production too: without a key the feed is off and match data is entered by
     * club staff through the admin match console, which is how it worked before the feed.
     * An empty value counts as unset, because that is how `.env.example` ships it.
     */
    FOOTBALL_API_KEY: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => v === undefined || /^[A-Za-z0-9]{16,64}$/.test(v), {
        message:
          'FOOTBALL_API_KEY must be the key from the API-Football dashboard (letters and digits only), with no quotes or "Bearer"',
      }),
    FOOTBALL_API_URL: z.url().default('https://v3.football.api-sports.io'),
    /** Bnei Sakhnin in the provider's numbering. */
    FOOTBALL_TEAM_ID: z.coerce.number().int().positive().default(4481),
    /** Ligat Ha'Al in the provider's numbering: the competition whose table the app shows. */
    FOOTBALL_LEAGUE_ID: z.coerce.number().int().positive().default(383),
    /**
     * The provider's season year (2026 for 2026/27). Normally left unset and worked out from
     * the date; set it only to pin a season while the provider is late rolling over.
     */
    FOOTBALL_SEASON: z.preprocess(
      // Empty means unset, as for the key: coercing "" gives 0, which would fail the range.
      (v) => (v === '' ? undefined : v),
      z.coerce.number().int().min(2000).max(2100).optional(),
    ),
    /**
     * How often a match in progress is fetched. The free plan allows 100 requests a day, and
     * 90 seconds keeps a whole match day inside it with room for fixtures and the table.
     */
    FOOTBALL_LIVE_POLL_SECONDS: z.coerce.number().int().min(15).max(600).default(90),

    /**
     * The club website's database: where the app's fixtures, results, live scores, lineups,
     * team statistics, league table and highlights come from (modules/football/club-site-feed).
     *
     * The website keeps that data in step with the Israel Football Association's data service,
     * and its staff correct it there, so the app shows what sakhninfc.com shows. Read only:
     * every query runs in a READ ONLY transaction, which PostgreSQL enforces. When set, it
     * takes over from the API-Football feed above, which then stays off.
     *
     * The database listens only on the website server's loopback, so the URL names it as that
     * server sees it (127.0.0.1:5432) and CLUB_SITE_SSH_* open a tunnel to it. Without
     * CLUB_SITE_SSH_HOST the URL is used as it is. Unset or empty, the feed is off.
     */
    CLUB_SITE_DATABASE_URL: z.preprocess(
      blankAsUnset,
      z.url({ protocol: /^postgres(ql)?$/ }).optional(),
    ),
    CLUB_SITE_SSH_HOST: z.preprocess(blankAsUnset, z.string().trim().min(1).optional()),
    CLUB_SITE_SSH_PORT: z.preprocess(
      blankAsUnset,
      z.coerce.number().int().min(1).max(65535).default(22),
    ),
    CLUB_SITE_SSH_USER: z.preprocess(blankAsUnset, z.string().trim().min(1).optional()),
    CLUB_SITE_SSH_PASSWORD: z.preprocess(blankAsUnset, z.string().min(1).optional()),
    /**
     * The website server's SSH host keys, as `SHA256:…` fingerprints separated by commas
     * (`ssh-keygen -lf` prints them). The tunnel refuses any other key, so a machine posing as
     * the server gets neither the password nor a query. Required whenever CLUB_SITE_SSH_HOST is
     * set, in every environment.
     */
    CLUB_SITE_SSH_HOST_FINGERPRINTS: z.preprocess(
      blankAsUnset,
      z
        .string()
        .trim()
        .regex(/^SHA256:[A-Za-z0-9+/]{43}(\s*,\s*SHA256:[A-Za-z0-9+/]{43})*$/, {
          message:
            'CLUB_SITE_SSH_HOST_FINGERPRINTS must be SHA256:… fingerprints separated by commas',
        })
        .optional(),
    ),
    /** Bnei Sakhnin in the website's (the IFA data service's) numbering. */
    CLUB_SITE_TEAM_ID: z.coerce.number().int().positive().default(15960),
    /** Ligat Ha'Al in the website's numbering: the league whose table the app shows. */
    CLUB_SITE_LEAGUE_ID: z.coerce.number().int().positive().default(902),

    /** Object storage (Silo locally, any S3-compatible provider in deployed environments). */
    S3_ENDPOINT: z.url().default('http://localhost:9000'),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().default('sakhnin-media'),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    S3_FORCE_PATH_STYLE: envBoolean(true),

    // 127.0.0.1 rather than 'localhost': Node prefers IPv6 (::1) when resolving
    // localhost, but the local stack binds IPv4 only, so 'localhost' fails with
    // ECONNREFUSED ::1:1025 on an otherwise correct configuration.
    SMTP_HOST: z.string().default('127.0.0.1'),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_FROM: z.email().default('no-reply@sakhninfc.local'),

    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    /** Default locale. Arabic is the club's primary language — see docs/DESIGN_SYSTEM.md. */
    DEFAULT_LOCALE: z.enum(['ar', 'he', 'en']).default('ar'),

    /**
     * How many reverse proxies sit in front of this process.
     *
     * Rate limiting keys on the client IP. With this at 0 — no proxy — Express reports the
     * socket address, which is correct when nothing is in front. Behind a load balancer or
     * TLS terminator that socket address is *the proxy's*, identical for every request, so
     * **the entire user base shares one bucket**: verified locally that three distinct
     * client addresses all received 429 once thirty combined requests had been made, one of
     * them on its first request. On match day that is the app failing for everybody at once.
     *
     * A hop count rather than `true`. Trusting the header outright lets any client set
     * `X-Forwarded-For` to whatever it likes — evading the limit entirely and poisoning
     * every log line that records an address. A count tells Express exactly how many
     * entries at the end of that header it wrote itself, and the client-controlled part is
     * ignored.
     *
     * Set it to the number of proxies you actually run. Guessing high is the unsafe
     * direction.
     */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(120),

    /**
     * Optional content importer. Off by default in every environment, and must never run
     * in production — enforced below. See docs/EXISTING_WEBSITE_RELATIONSHIP.md §6.
     */
    CONTENT_IMPORTER_ENABLED: envBoolean(false),
  })
  .superRefine((env, ctx) => {
    // In every environment: a tunnel needs an account to open it, and the server's key pinned.
    // The password is the live website's wherever the API runs, and a developer's laptop on
    // someone else's network is as easy to fool as a server.
    if (env.CLUB_SITE_SSH_HOST) {
      for (const [path, value] of [
        ['CLUB_SITE_SSH_USER', env.CLUB_SITE_SSH_USER],
        ['CLUB_SITE_SSH_PASSWORD', env.CLUB_SITE_SSH_PASSWORD],
      ] as const) {
        if (!value) {
          ctx.addIssue({
            code: 'custom',
            path: [path],
            message: `${path} is required when CLUB_SITE_SSH_HOST is set`,
          });
        }
      }
      if (env.CLUB_SITE_SSH_HOST_FINGERPRINTS === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['CLUB_SITE_SSH_HOST_FINGERPRINTS'],
          message:
            "CLUB_SITE_SSH_HOST_FINGERPRINTS is required when CLUB_SITE_SSH_HOST is set: without it the tunnel would send the website's password to whichever machine answers",
        });
      }
    }

    if (env.NODE_ENV !== 'production') return;

    const requireProd = (cond: boolean, path: string, message: string) => {
      if (!cond) ctx.addIssue({ code: 'custom', path: [path], message });
    };

    requireProd(
      !env.CORS_ORIGINS.includes('*'),
      'CORS_ORIGINS',
      'CORS_ORIGINS must not contain "*" in production',
    );
    requireProd(
      env.APP_PUBLIC_URL.startsWith('https://'),
      'APP_PUBLIC_URL',
      'APP_PUBLIC_URL must use https in production — it is sent to supporters in reset emails',
    );
    requireProd(
      env.API_PUBLIC_URL.startsWith('https://'),
      'API_PUBLIC_URL',
      'API_PUBLIC_URL must use https in production',
    );
    requireProd(
      env.JWT_SECRET.length >= 48,
      'JWT_SECRET',
      'JWT_SECRET must be at least 48 characters in production',
    );
    requireProd(
      !env.CONTENT_IMPORTER_ENABLED,
      'CONTENT_IMPORTER_ENABLED',
      'The content importer must never run in production — see docs/EXISTING_WEBSITE_RELATIONSHIP.md §6',
    );
    // Every one of these arrived as a local-stack default in `.env.example`, and every one
    // was accepted in production before this — verified by booting with each in turn.
    for (const [path, value] of [
      ['DATABASE_URL', env.DATABASE_URL],
      ['REDIS_URL', env.REDIS_URL],
      ['S3_ENDPOINT', env.S3_ENDPOINT],
      ['SMTP_HOST', env.SMTP_HOST],
    ] as const) {
      requireProd(
        !pointsAtThisMachine(value),
        path,
        `${path} points at this machine in production. Nothing is listening there.`,
      );
    }

    requireProd(
      !LOCAL_STACK_S3.includes(env.S3_ACCESS_KEY) &&
        !LOCAL_STACK_S3.includes(env.S3_SECRET_KEY),
      'S3_ACCESS_KEY',
      'These are the local object-storage credentials from .env.example, which are published in the repository.',
    );
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Parse and validate `process.env`.
 *
 * Throws with every problem listed at once, rather than one per restart.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const problems = result.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');

    throw new Error(
      `Invalid environment configuration:\n${problems}\n\n` +
        `See apps/api/.env.example for the expected variables.\n` +
        `Never commit real values — use a secret manager in deployed environments.`,
    );
  }

  return result.data;
}
