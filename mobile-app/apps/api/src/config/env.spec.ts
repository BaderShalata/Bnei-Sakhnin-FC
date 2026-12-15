import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

/**
 * These tests exist because the production guards in the env schema are the kind of thing
 * that silently stops working. A guard nobody tests is a guard nobody can rely on — as
 * this project already learned when a CI check kept passing against a path that had moved
 * (see CONTRIBUTING.md).
 */

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
  REDIS_URL: 'redis://localhost:6380',
  JWT_SECRET: 'x'.repeat(48),
  S3_ACCESS_KEY: 'key',
  S3_SECRET_KEY: 'secret',
};

describe('loadEnv', () => {
  it('applies documented defaults in development', () => {
    const env = loadEnv({ ...base });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.DEFAULT_LOCALE).toBe('ar'); // Arabic-first
    expect(env.CONTENT_IMPORTER_ENABLED).toBe(false);
    // Zero means "nothing in front of us", which is right locally and wrong the moment a
    // load balancer exists — at which point every request appears to come from the proxy
    // and the whole user base shares one rate-limit bucket.
    expect(env.TRUST_PROXY_HOPS).toBe(0);
  });

  it('reads "false" as false, which Zod\'s coercion does not', () => {
    // The bug this replaced: `z.coerce.boolean()` applies JavaScript truthiness to the
    // string, so every one of these was `true`. Both settings it affected fail in the
    // dangerous direction — `CONTENT_IMPORTER_ENABLED=false` switched **on** the importer
    // that must never run, and `S3_FORCE_PATH_STYLE=false` would have produced broken
    // URLs against real S3 on the day of a deploy.
    for (const falsey of ['false', 'FALSE', '0', 'no', 'off', ' false ']) {
      expect(loadEnv({ ...base, CONTENT_IMPORTER_ENABLED: falsey })).toMatchObject({
        CONTENT_IMPORTER_ENABLED: false,
      });
    }
    for (const truthy of ['true', 'TRUE', '1', 'yes', 'on']) {
      expect(loadEnv({ ...base, CONTENT_IMPORTER_ENABLED: truthy })).toMatchObject({
        CONTENT_IMPORTER_ENABLED: true,
      });
    }
  });

  it('refuses a boolean it does not recognise rather than guessing', () => {
    // Falling back to the default would turn a typo into a setting nobody chose, and the
    // typo would be invisible precisely because the default is the safe-looking value.
    expect(() => loadEnv({ ...base, CONTENT_IMPORTER_ENABLED: 'maybe' })).toThrow(
      /Expected a boolean/,
    );
    expect(() => loadEnv({ ...base, S3_FORCE_PATH_STYLE: 'ye' })).toThrow(
      /Expected a boolean/,
    );
  });

  it('keeps the documented defaults when a boolean is absent or empty', () => {
    expect(loadEnv({ ...base }).S3_FORCE_PATH_STYLE).toBe(true);
    expect(loadEnv({ ...base, S3_FORCE_PATH_STYLE: '' }).S3_FORCE_PATH_STYLE).toBe(true);
  });

  it('reads the proxy hop count as a number, and refuses a negative one', () => {
    expect(loadEnv({ ...base, TRUST_PROXY_HOPS: '2' }).TRUST_PROXY_HOPS).toBe(2);
    // Not merely invalid — a negative hop count would be silently coerced by Express into
    // trusting nothing, which is the failure this setting exists to prevent.
    expect(() => loadEnv({ ...base, TRUST_PROXY_HOPS: '-1' })).toThrow();
  });

  it('rejects a missing DATABASE_URL', () => {
    const { DATABASE_URL: _omitted, ...rest } = base;
    expect(() => loadEnv(rest as NodeJS.ProcessEnv)).toThrow(/DATABASE_URL/);
  });

  it('refuses the placeholder secret published in .env.example', () => {
    // The one that mattered: the old placeholder was 55 characters, so it cleared both the
    // 32-character development minimum and the 48-character production one. A deployment
    // that copied the example and skipped the one step the README asks for booted signing
    // every token with a secret anyone who can read this repository already has.
    //
    // Refused in every environment, not only production: a shared development secret is
    // how a token minted against one environment turns out to work against another.
    for (const env of ['development', 'staging', 'production']) {
      expect(() =>
        loadEnv({
          ...base,
          NODE_ENV: env,
          CORS_ORIGINS: 'https://admin.example',
          API_PUBLIC_URL: 'https://api.example',
          DATABASE_URL: 'postgresql://u:p@db.example:5432/x',
          JWT_SECRET: 'replace-me-with-openssl-rand-base64-48-minimum-32-chars',
        }),
      ).toThrow(/placeholder/i);
    }
  });

  it('refuses the other placeholder shapes people reach for', () => {
    for (const secret of [
      'changeme'.padEnd(48, '!'),
      'your-secret-goes-here'.padEnd(48, '!'),
      'REPLACE-ME'.padEnd(48, '!'),
    ]) {
      expect(() => loadEnv({ ...base, JWT_SECRET: secret })).toThrow(/placeholder/i);
    }
  });

  it('accepts a real generated secret', () => {
    // A guard that fires on a correct value gets removed, and then it guards nothing.
    // This is the shape `openssl rand -base64 48` produces.
    const generated = 'K8Zq3vX1nR7pL2mT9wY4bC6dF0gH5jN8sV1xA3zQ7eU2iO4kP6rM9tB0yD5fG7hJ';
    expect(loadEnv({ ...base, JWT_SECRET: generated }).JWT_SECRET).toBe(generated);
  });

  it('rejects a short JWT_SECRET', () => {
    expect(() => loadEnv({ ...base, JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
  });

  it('reports every problem at once, not one per restart', () => {
    const { DATABASE_URL: _d, REDIS_URL: _r, ...rest } = base;
    try {
      loadEnv(rest);
      expect.unreachable('should have thrown');
    } catch (e) {
      const message = (e as Error).message;
      expect(message).toMatch(/DATABASE_URL/);
      expect(message).toMatch(/REDIS_URL/);
    }
  });

  it('leaves the live data feed off until a key is set, in production too', () => {
    // An empty value is how .env.example ships it, and it means "off", not "invalid".
    const env = loadEnv({ ...base, FOOTBALL_API_KEY: '', FOOTBALL_SEASON: '' });
    expect(env.FOOTBALL_API_KEY).toBeUndefined();
    expect(env.FOOTBALL_SEASON).toBeUndefined();
    expect(env.FOOTBALL_TEAM_ID).toBe(4481);
    expect(env.FOOTBALL_LEAGUE_ID).toBe(383);
    expect(env.FOOTBALL_LIVE_POLL_SECONDS).toBe(90);
  });

  it('refuses a feed key pasted with quotes or a scheme in front', () => {
    expect(() =>
      loadEnv({ ...base, FOOTBALL_API_KEY: 'Bearer abcdef0123456789abcd' }),
    ).toThrow(/FOOTBALL_API_KEY/);
    expect(
      loadEnv({ ...base, FOOTBALL_API_KEY: 'testkeytestkeytestkeytestkey' }),
    ).toMatchObject({ FOOTBALL_API_KEY: 'testkeytestkeytestkeytestkey' });
  });

  it('will not poll a live match faster than every 15 seconds', () => {
    // The provider updates live data every 15 seconds; faster only burns the quota.
    expect(() => loadEnv({ ...base, FOOTBALL_LIVE_POLL_SECONDS: '5' })).toThrow(
      /FOOTBALL_LIVE_POLL_SECONDS/,
    );
  });

  describe('the club website feed', () => {
    const FP = `SHA256:${'A'.repeat(43)}`;
    const site = {
      CLUB_SITE_DATABASE_URL:
        'postgresql://reader:secret@127.0.0.1:5432/sakhninfc?schema=public',
      CLUB_SITE_SSH_HOST: 'site.example',
      CLUB_SITE_SSH_PORT: '2020',
      CLUB_SITE_SSH_USER: 'reader',
      CLUB_SITE_SSH_PASSWORD: 'secret',
      CLUB_SITE_SSH_HOST_FINGERPRINTS: FP,
    };

    it('is off until a database is set, empty values included', () => {
      const env = loadEnv({ ...base, CLUB_SITE_DATABASE_URL: '', CLUB_SITE_SSH_HOST: ' ' });
      expect(env.CLUB_SITE_DATABASE_URL).toBeUndefined();
      expect(env.CLUB_SITE_SSH_HOST).toBeUndefined();
      expect(env.CLUB_SITE_SSH_PORT).toBe(22);
      expect(env.CLUB_SITE_TEAM_ID).toBe(15960);
      expect(env.CLUB_SITE_LEAGUE_ID).toBe(902);
    });

    it('reads a tunnelled database', () => {
      expect(loadEnv({ ...base, ...site })).toMatchObject({ CLUB_SITE_SSH_PORT: 2020 });
    });

    it('needs the account to open a tunnel with', () => {
      expect(() => loadEnv({ ...base, ...site, CLUB_SITE_SSH_PASSWORD: '' })).toThrow(
        /CLUB_SITE_SSH_PASSWORD is required/,
      );
      expect(() => loadEnv({ ...base, ...site, CLUB_SITE_SSH_USER: undefined })).toThrow(
        /CLUB_SITE_SSH_USER is required/,
      );
    });

    it("will not open a tunnel without the server's key pinned, in any environment", () => {
      // The password is the live website's wherever the API runs: a development or staging
      // machine that trusted whichever server answered would hand it to an impostor.
      for (const nodeEnv of ['development', 'test', 'staging']) {
        for (const unpinned of [undefined, '', ' ']) {
          expect(() =>
            loadEnv({
              ...base,
              ...site,
              NODE_ENV: nodeEnv,
              CLUB_SITE_SSH_HOST_FINGERPRINTS: unpinned,
            }),
          ).toThrow(
            /CLUB_SITE_SSH_HOST_FINGERPRINTS is required when CLUB_SITE_SSH_HOST is set/,
          );
        }
      }
      // A database reached without a tunnel has no server key to pin.
      expect(
        loadEnv({
          ...base,
          CLUB_SITE_DATABASE_URL: site.CLUB_SITE_DATABASE_URL,
        }).CLUB_SITE_SSH_HOST_FINGERPRINTS,
      ).toBeUndefined();
    });

    it('refuses a database URL that is not PostgreSQL, and malformed host key fingerprints', () => {
      expect(() =>
        loadEnv({ ...base, CLUB_SITE_DATABASE_URL: 'https://sakhninfc.com' }),
      ).toThrow(/CLUB_SITE_DATABASE_URL/);
      expect(() =>
        loadEnv({ ...base, ...site, CLUB_SITE_SSH_HOST_FINGERPRINTS: 'ssh-ed25519 AAAA' }),
      ).toThrow(/CLUB_SITE_SSH_HOST_FINGERPRINTS/);
      expect(
        loadEnv({ ...base, ...site, CLUB_SITE_SSH_HOST_FINGERPRINTS: `${FP}, ${FP}` }),
      ).toMatchObject({ CLUB_SITE_SSH_HOST_FINGERPRINTS: `${FP}, ${FP}` });
    });
  });

  it('parses CORS_ORIGINS into a trimmed list', () => {
    const env = loadEnv({
      ...base,
      CORS_ORIGINS: 'https://a.test, https://b.test ',
    });
    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });

  describe('FIREBASE_PROJECT_ID', () => {
    it('is optional, and empty means unset — the way .env.example ships it', () => {
      // Unset switches social sign-in off (503 SOCIAL_SIGN_IN_UNAVAILABLE); it must never be
      // a reason the API refuses to boot.
      expect(loadEnv({ ...base }).FIREBASE_PROJECT_ID).toBeUndefined();
      expect(
        loadEnv({ ...base, FIREBASE_PROJECT_ID: '' }).FIREBASE_PROJECT_ID,
      ).toBeUndefined();
      expect(
        loadEnv({ ...base, FIREBASE_PROJECT_ID: '  ' }).FIREBASE_PROJECT_ID,
      ).toBeUndefined();
    });

    it('keeps a real project id', () => {
      expect(
        loadEnv({ ...base, FIREBASE_PROJECT_ID: 'sakhnin-fc-prod' }).FIREBASE_PROJECT_ID,
      ).toBe('sakhnin-fc-prod');
    });

    it('refuses the project number or a pasted URL', () => {
      // Either would boot happily and then fail every token on an audience mismatch that only
      // the logs would show.
      for (const wrong of ['123456789012', 'https://securetoken.google.com/sakhnin-fc']) {
        expect(() => loadEnv({ ...base, FIREBASE_PROJECT_ID: wrong })).toThrow(
          /FIREBASE_PROJECT_ID/,
        );
      }
    });
  });

  describe('production guards', () => {
    // Genuinely well-formed. It previously inherited the local Redis URL and the local storage
    // credentials from `base` and still passed, because nothing checked either — so the
    // fixture named "a well-formed production environment" was not one. The new guards
    // failed it, which is the guards working.
    const prod = {
      ...base,
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db.internal:5432/db',
      REDIS_URL: 'redis://cache.internal:6379',
      API_PUBLIC_URL: 'https://api.sakhninfc.com',
      APP_PUBLIC_URL: 'https://sakhninfc.com',
      CORS_ORIGINS: 'https://admin.sakhninfc.com',
      S3_ENDPOINT: 'https://s3.eu-west-1.amazonaws.com',
      S3_ACCESS_KEY: 'AKIAEXAMPLEKEY',
      S3_SECRET_KEY: 'anexamplesecretnotfromtherepository',
      SMTP_HOST: 'smtp.postmarkapp.com',
    };

    it('refuses a plaintext app URL in production', () => {
      // It is sent to supporters in reset emails. A plaintext link is one anybody on the
      // network between them and the club can read the token out of — and the token is a
      // password change.
      expect(() => loadEnv({ ...prod, APP_PUBLIC_URL: 'http://sakhninfc.com' })).toThrow(
        /APP_PUBLIC_URL/,
      );
    });

    it('accepts a well-formed production environment', () => {
      expect(() => loadEnv(prod as NodeJS.ProcessEnv)).not.toThrow();
    });

    it("will not open a tunnel to the club website without the server's key pinned", () => {
      const tunnel = {
        ...prod,
        CLUB_SITE_DATABASE_URL: 'postgresql://reader:secret@127.0.0.1:5432/sakhninfc',
        CLUB_SITE_SSH_HOST: 'site.example',
        CLUB_SITE_SSH_USER: 'reader',
        CLUB_SITE_SSH_PASSWORD: 'secret',
      };
      expect(() => loadEnv(tunnel as NodeJS.ProcessEnv)).toThrow(
        /CLUB_SITE_SSH_HOST_FINGERPRINTS is required when CLUB_SITE_SSH_HOST is set/,
      );
      expect(() =>
        loadEnv({
          ...tunnel,
          CLUB_SITE_SSH_HOST_FINGERPRINTS: `SHA256:${'A'.repeat(43)}`,
        }),
      ).not.toThrow();
    });

    it('rejects wildcard CORS', () => {
      expect(() => loadEnv({ ...prod, CORS_ORIGINS: '*' })).toThrow(/CORS_ORIGINS/);
    });

    it('rejects a non-https public URL', () => {
      expect(() => loadEnv({ ...prod, API_PUBLIC_URL: 'http://api.sakhninfc.com' })).toThrow(
        /API_PUBLIC_URL/,
      );
    });

    it('rejects a JWT secret that is merely long enough for development', () => {
      expect(() => loadEnv({ ...prod, JWT_SECRET: 'x'.repeat(32) })).toThrow(/JWT_SECRET/);
    });

    it('refuses to boot with the content importer enabled', () => {
      expect(() => loadEnv({ ...prod, CONTENT_IMPORTER_ENABLED: 'true' })).toThrow(
        /importer must never run in production/,
      );
    });

    it('refuses every local-stack default that .env.example ships', () => {
      // All six were accepted in production before this, verified by booting with each in
      // turn. They arrive together — someone copies the example, changes the database URL,
      // and leaves the rest.
      //
      // SMTP is the one that matters most. Pointed at mailpit it fails *silently*: every
      // verification and password-reset message goes to a catcher that is not running,
      // supporters register and never hear back, and nothing reports an error anywhere.
      const cases: [string, Record<string, string>][] = [
        ['DATABASE_URL', { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/x' }],
        ['REDIS_URL', { REDIS_URL: 'redis://localhost:6380' }],
        ['S3_ENDPOINT', { S3_ENDPOINT: 'http://localhost:9000' }],
        ['SMTP_HOST', { SMTP_HOST: '127.0.0.1' }],
        [
          'S3 credentials',
          { S3_ACCESS_KEY: 'sakhnin_local', S3_SECRET_KEY: 'sakhnin_local_dev' },
        ],
      ];
      for (const [name, extra] of cases) {
        expect(() => loadEnv({ ...prod, ...extra }), name).toThrow();
      }
    });

    it('catches 127.0.0.1, not just the word localhost', () => {
      // The guard this replaced was a substring test for "localhost" on DATABASE_URL
      // alone, so `postgresql://u:p@127.0.0.1:5432/x` walked straight past it.
      expect(() =>
        loadEnv({ ...prod, DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/x' }),
      ).toThrow(/points at this machine/);
    });

    it('refuses to boot pointed at a localhost database', () => {
      expect(() =>
        loadEnv({
          ...prod,
          DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
        }),
      ).toThrow(/DATABASE_URL/);
    });
  });
});
