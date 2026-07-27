import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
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

  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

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
