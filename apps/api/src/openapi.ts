import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';

/**
 * One definition of the OpenAPI document, shared by the dev-time Swagger UI in `main.ts`
 * and by `scripts/emit-openapi.ts`, which writes the committed copy in
 * `packages/api-contracts`. Two call sites building their own documents would drift, and
 * a contract that disagrees with the docs page is worse than either alone.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Sakhnin FC API')
    .setDescription('Backend API for the Bnei Sakhnin official platform')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, config);
}
