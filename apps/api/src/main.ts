import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';

import { AppModule } from './app.module';
import { loadEnv } from './config/env';
import { AllExceptionsFilter } from './shared/errors/all-exceptions.filter';

async function bootstrap(): Promise<void> {
  // Validated before anything else. A bad environment should fail here, loudly, not
  // three hours later on a code path nobody exercised.
  const env = loadEnv();

  // Typed as the Express application so `set('trust proxy', …)` is a real method rather
  // than a reach through `getHttpAdapter().getInstance()`, which is `any`.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    // Required for payment webhooks. A signature is over the bytes the provider sent, and
    // re-serialising the parsed body will not reproduce them — key order and whitespace are
    // not preserved. Without this every webhook fails signature verification, which looks
    // exactly like an attack and is in fact a missing flag.
    rawBody: true,
  });
  app.useLogger(app.get(Logger));

  // Must come before anything that reads a client address — rate limiting, and every log
  // line carrying one. See TRUST_PROXY_HOPS in config/env.ts for why this is a count and
  // not `true`.
  if (env.TRUST_PROXY_HOPS > 0) {
    app.set('trust proxy', env.TRUST_PROXY_HOPS);
  }

  // A deliberate limit rather than the body parser's 100kb default.
  //
  // An article carries three bodies, and Arabic and Hebrew are two bytes a character in
  // UTF-8 — so a long piece in three languages passes 100kb easily, and the default was
  // rejecting real editorial work by accident rather than by decision. One megabyte is
  // comfortably above any article and still far below anything worth calling an upload;
  // media goes through presigned URLs straight to storage, never through here.
  app.useBodyParser('json', { limit: '1mb' });

  app.use(helmet());

  app.enableCors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
  });

  // /api/v1/... — versioned from the first release, because retrofitting versioning
  // onto a shipped mobile app is not possible: old clients never update.
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip unknown properties
      forbidNonWhitelisted: true, // and reject requests that send them
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  // Not exposed in production: the schema is a map of the attack surface, and it is
  // published to clients through packages/api-contracts instead.
  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Sakhnin FC API')
      .setDescription('Backend API for the Bnei Sakhnin official platform')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }

  await app.listen(env.PORT);

  const logger = app.get(Logger);
  logger.log(
    `API listening on port ${env.PORT} [${env.NODE_ENV}] — default locale ${env.DEFAULT_LOCALE}`,
  );
  if (env.NODE_ENV !== 'production') {
    logger.log(`OpenAPI docs at ${env.API_PUBLIC_URL}/api/docs`);
  }
}

void bootstrap();
