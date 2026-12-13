import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';

import { RedisThrottlerStorage } from './shared/throttling/redis-throttler.storage';

import { loadEnv, type Env } from './config/env';
import { DatabaseModule } from './shared/database/database.module';
import { AuditModule } from './shared/audit/audit.module';
import { MailModule } from './shared/mail/mail.module';
import { AuthzModule } from './shared/authz/authz.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { ContentModule } from './modules/content/content.module';
import { FootballModule } from './modules/football/football.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { EngagementModule } from './modules/engagement/engagement.module';
import { TicketingModule } from './modules/ticketing/ticketing.module';
import { CommerceModule } from './modules/commerce/commerce.module';
import { CommunityModule } from './modules/community/community.module';
import { MembershipModule } from './modules/membership/membership.module';
import { FlagsModule } from './shared/flags/flags.module';
import { SearchModule } from './modules/search/search.module';

const env = loadEnv();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // The Zod schema is the single source of truth; @nestjs/config just distributes it.
      load: [(): { env: Env } => ({ env })],
    }),

    LoggerModule.forRoot({
      pinoHttp: {
        level: env.LOG_LEVEL,
        // Human-readable locally; structured JSON everywhere else, because that is what
        // log aggregation can actually query.
        //
        // Spread rather than `transport: undefined` — with exactOptionalPropertyTypes an
        // optional property must be omitted, not set to undefined.
        ...(env.NODE_ENV === 'development'
          ? { transport: { target: 'pino-pretty', options: { singleLine: true } } }
          : {}),

        // Correlates a client-reported failure with server logs across API and workers.
        genReqId: (req, res) => {
          const existing = req.headers['x-request-id'];
          const id = typeof existing === 'string' && existing ? existing : randomUUID();
          res.setHeader('x-request-id', id);
          return id;
        },

        // Redaction allowlist. Nothing here may ever reach a log line.
        // docs/ARCHITECTURE.md §8.5.
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.headers["x-api-key"]',
            'res.headers["set-cookie"]',
            'req.body.password',
            'req.body.passwordConfirmation',
            'req.body.otp',
            'req.body.token',
            'req.body.refreshToken',
            // A Firebase ID token is a bearer credential until it expires: POST /auth/social
            // will exchange it for a session for whoever holds it.
            'req.body.idToken',
            'req.body.cardNumber',
            'req.body.cvv',
          ],
          censor: '[redacted]',
        },

        customLogLevel: (_req, res, err) => {
          if (err || res.statusCode >= 500) return 'error';
          if (res.statusCode >= 400) return 'warn';
          return 'info';
        },
      },
    }),

    // The counters live in Redis, shared by every instance. The in-process default kept a
    // separate counter per instance, so running two silently doubled every limit — and a
    // match-day scale-up to ten instances would have multiplied the search limit by ten at
    // the moment it matters most. This closes the "partly built" item ARCHITECTURE §
    // documented since Phase 2.
    //
    // Test keeps the in-process storage: the suite must not require Redis, and what the
    // tests exercise is the limits, not the storage.
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'default',
          ttl: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
          limit: env.RATE_LIMIT_MAX_REQUESTS,
        },
      ],
      ...(env.NODE_ENV !== 'test'
        ? {
            storage: new RedisThrottlerStorage(
              new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true }),
            ),
          }
        : {}),
    }),

    DatabaseModule,
    AuditModule,
    MailModule,
    AuthzModule,
    IdentityModule,
    ContentModule,
    FootballModule,
    MediaModule,
    NotificationsModule,
    SearchModule,
    EngagementModule,
    TicketingModule,
    CommerceModule,
    CommunityModule,
    MembershipModule,
    FlagsModule,
    HealthModule,
  ],
  providers: [
    // Registered before AuthzGuard so rate limiting is applied before any password
    // hashing or database work — otherwise the expensive path is the attackable one.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
