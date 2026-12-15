import 'reflect-metadata';

import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { UpsertVideoDto } from './admin-videos.controller';

/**
 * What the admin video form may send, read by the pipe main.ts installs for every request.
 *
 * The length is what changed: a YouTube video has none to send, so the field may be null or
 * left out, and the service decides from the link whether one was needed. The pipe converts
 * values to the declared type, and that must not turn a null length into 0, which the
 * service would refuse as too short.
 */
const pipe = new ValidationPipe({
  // The options main.ts gives the global pipe.
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});

const body = (durationSeconds?: unknown) => ({
  sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
  ...(durationSeconds === undefined ? {} : { durationSeconds }),
  translations: [{ locale: 'ar', title: 'أهداف المباراة' }],
});

const read = (value: unknown): Promise<UpsertVideoDto> =>
  pipe.transform(value, { type: 'body', metatype: UpsertVideoDto }) as Promise<UpsertVideoDto>;

describe('the admin video form', () => {
  it('may send no length, as null or not at all', async () => {
    expect((await read(body(null))).durationSeconds).toBeNull();
    expect((await read(body())).durationSeconds).toBeUndefined();
  });

  it('still sends a length as whole seconds, converting the form text', async () => {
    expect((await read(body(95))).durationSeconds).toBe(95);
    expect((await read(body('95'))).durationSeconds).toBe(95);
  });

  it('refuses a length that is not whole seconds between one and a day', async () => {
    for (const bad of [0, 1.5, 24 * 60 * 60 + 1, 'ninety']) {
      await expect(read(body(bad)), String(bad)).rejects.toBeTruthy();
    }
  });
});
