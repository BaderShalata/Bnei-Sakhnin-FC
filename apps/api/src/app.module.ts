import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';

import { loadEnv, type Env } from './config/env';
import { DatabaseModule } from './shared/database/database.module';
import { HealthModule } from './modules/health/health.module';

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

    DatabaseModule,
    HealthModule,
  ],
})
export class AppModule {}
