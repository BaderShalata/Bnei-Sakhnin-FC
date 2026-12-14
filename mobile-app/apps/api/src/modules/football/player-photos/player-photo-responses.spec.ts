import { describe, expect, it, vi } from 'vitest';
import type { Response } from 'express';

import { AppError } from '@/shared/errors/error-codes';
import type { TeamCrestService } from '../crests/team-crest.service';
import { FootballController } from '../football.controller';
import type { FootballService } from '../football.service';
import type { MatchDetailService } from '../match-detail.service';
import type { SquadService } from '../squad.service';
import type { StandingsService } from '../standings.service';
import type { PlayerPhotoService } from './player-photo.service';
import { ClubSitePhotoService } from '../club-site/club-site-photo.service';
import type { MatchLiveService } from '../live/match-live.service';
import type { MatchPageCache } from '../live/match-page-cache';

/**
 * The photo endpoint answers like the crest endpoint: with headers that let every phone keep
 * the image for good once it has the current version, and with nothing for a request that
 * does not name a player the club holds a photo of.
 */

const VERSION = 'e543ea203edf';

function fakeResponse() {
  const headers: Record<string, string> = {};
  const res = {
    set: vi.fn((values: Record<string, string>) => Object.assign(headers, values)),
    send: vi.fn(),
  };
  return { res, headers };
}

function controller(read: PlayerPhotoService['read']) {
  return new FootballController(
    {} as FootballService,
    {} as SquadService,
    {} as StandingsService,
    {} as MatchDetailService,
    {} as TeamCrestService,
    { read } as PlayerPhotoService,
    {} as ClubSitePhotoService,
    {} as MatchPageCache,
    {} as MatchLiveService,
  );
}

describe('GET /football/player-photos/:id', () => {
  const body = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  const read = vi.fn().mockResolvedValue({ version: VERSION, body, contentType: 'image/png' });

  it('lets the current version be cached for a year', async () => {
    const { res, headers } = fakeResponse();
    await controller(read).playerPhoto('130164', VERSION, res as unknown as Response);
    expect(read).toHaveBeenCalledWith(130164);
    expect(headers).toEqual({
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: `"${VERSION}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    expect(res.send).toHaveBeenCalledWith(body);
  });

  it('serves an old or missing version briefly', async () => {
    for (const v of ['000000000000', undefined]) {
      const { res, headers } = fakeResponse();
      await controller(read).playerPhoto('130164', v, res as unknown as Response);
      expect(headers['Cache-Control']).toBe('public, max-age=300');
      expect(res.send).toHaveBeenCalledWith(body);
    }
  });

  it('answers 404 for a player without a photo', async () => {
    const { res } = fakeResponse();
    const missing = vi.fn().mockResolvedValue(null);
    const attempt = controller(missing).playerPhoto(
      '130164',
      VERSION,
      res as unknown as Response,
    );
    await expect(attempt).rejects.toBeInstanceOf(AppError);
    await expect(attempt).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(res.send).not.toHaveBeenCalled();
  });

  it('answers 404 for a path that names no player, without looking', async () => {
    const lookup = vi.fn();
    for (const id of ['abc', '0', '-1', '01', '1.5', '..%2Fcrests']) {
      const { res } = fakeResponse();
      await expect(
        controller(lookup).playerPhoto(id, VERSION, res as unknown as Response),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(lookup).not.toHaveBeenCalled();
  });
});
