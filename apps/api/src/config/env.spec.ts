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
    const env = loadEnv({ ...base } as NodeJS.ProcessEnv);
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.DEFAULT_LOCALE).toBe('ar'); // Arabic-first
    expect(env.CONTENT_IMPORTER_ENABLED).toBe(false);
  });

  it('rejects a missing DATABASE_URL', () => {
    const { DATABASE_URL: _omitted, ...rest } = base;
    expect(() => loadEnv(rest as NodeJS.ProcessEnv)).toThrow(/DATABASE_URL/);
  });

  it('rejects a short JWT_SECRET', () => {
    expect(() =>
      loadEnv({ ...base, JWT_SECRET: 'too-short' } as NodeJS.ProcessEnv),
    ).toThrow(/JWT_SECRET/);
  });

  it('reports every problem at once, not one per restart', () => {
    const { DATABASE_URL: _d, REDIS_URL: _r, ...rest } = base;
    try {
      loadEnv(rest as NodeJS.ProcessEnv);
      expect.unreachable('should have thrown');
    } catch (e) {
      const message = (e as Error).message;
      expect(message).toMatch(/DATABASE_URL/);
      expect(message).toMatch(/REDIS_URL/);
    }
  });

  it('parses CORS_ORIGINS into a trimmed list', () => {
    const env = loadEnv({
      ...base,
      CORS_ORIGINS: 'https://a.test, https://b.test ',
    } as NodeJS.ProcessEnv);
    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });

  describe('production guards', () => {
    const prod = {
      ...base,
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@db.internal:5432/db',
      API_PUBLIC_URL: 'https://api.sakhninfc.com',
      CORS_ORIGINS: 'https://admin.sakhninfc.com',
    };

    it('accepts a well-formed production environment', () => {
      expect(() => loadEnv(prod as NodeJS.ProcessEnv)).not.toThrow();
    });

    it('rejects wildcard CORS', () => {
      expect(() => loadEnv({ ...prod, CORS_ORIGINS: '*' } as NodeJS.ProcessEnv)).toThrow(
        /CORS_ORIGINS/,
      );
    });

    it('rejects a non-https public URL', () => {
      expect(() =>
        loadEnv({ ...prod, API_PUBLIC_URL: 'http://api.sakhninfc.com' } as NodeJS.ProcessEnv),
      ).toThrow(/API_PUBLIC_URL/);
    });

    it('rejects a JWT secret that is merely long enough for development', () => {
      expect(() =>
        loadEnv({ ...prod, JWT_SECRET: 'x'.repeat(32) } as NodeJS.ProcessEnv),
      ).toThrow(/JWT_SECRET/);
    });

    it('refuses to boot with the content importer enabled', () => {
      expect(() =>
        loadEnv({ ...prod, CONTENT_IMPORTER_ENABLED: 'true' } as NodeJS.ProcessEnv),
      ).toThrow(/importer must never run in production/);
    });

    it('refuses to boot pointed at a localhost database', () => {
      expect(() =>
        loadEnv({
          ...prod,
          DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
        } as NodeJS.ProcessEnv),
      ).toThrow(/DATABASE_URL/);
    });
  });
});
