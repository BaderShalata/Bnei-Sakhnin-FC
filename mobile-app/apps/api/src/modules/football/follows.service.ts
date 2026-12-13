import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';

export interface FollowedPlayer {
  slug: string;
  fullName: string;
  shortName: string;
  squadNumber: number | null;
  position: string;
  goals: number;
  locale: string;
  isFallbackLocale: boolean;
}

@Injectable()
export class FollowsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Follow a player.
   *
   * Idempotent: following someone already followed succeeds quietly rather than erroring.
   * A double-tap on a slow connection is the normal case, not a mistake, and reporting it
   * as a conflict would make the button feel broken.
   */
  async follow(userId: string, slug: string): Promise<{ following: true }> {
    const player = await this.prisma.player.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    if (!player) throw AppError.notFound('Player');

    await this.prisma.playerFollow.upsert({
      where: { userId_playerId: { userId, playerId: player.id } },
      update: {},
      create: { userId, playerId: player.id },
    });

    return { following: true };
  }

  /** Also idempotent — unfollowing someone not followed is not an error either. */
  async unfollow(userId: string, slug: string): Promise<{ following: false }> {
    const player = await this.prisma.player.findFirst({
      where: { slug },
      select: { id: true },
    });
    if (!player) throw AppError.notFound('Player');

    await this.prisma.playerFollow.deleteMany({ where: { userId, playerId: player.id } });
    return { following: false };
  }

  async isFollowing(userId: string, slug: string): Promise<boolean> {
    const row = await this.prisma.playerFollow.findFirst({
      where: { userId, player: { slug } },
      select: { userId: true },
    });
    return row !== null;
  }

  async list(userId: string, locale: string): Promise<FollowedPlayer[]> {
    const rows = await this.prisma.playerFollow.findMany({
      where: { userId, player: { isActive: true } },
      orderBy: { createdAt: 'desc' },
      include: { player: { include: { translations: true } } },
    });

    return rows.flatMap<FollowedPlayer>((row) => {
      const resolved = resolveTranslation(row.player.translations, locale);
      if (!resolved) return [];
      return [
        {
          slug: row.player.slug,
          fullName: resolved.translation.fullName,
          shortName: resolved.translation.shortName,
          squadNumber: row.player.squadNumber,
          position: row.player.position,
          goals: row.player.goals,
          locale: resolved.servedLocale,
          isFallbackLocale: resolved.isFallback,
        },
      ];
    });
  }

  /**
   * Everyone following a player.
   *
   * This is what the "My players" notification toggle actually means: when this player
   * scores, these are the supporters to notify — and only those who have that category
   * switched on. Both halves are needed, which is why the query filters on the preference
   * rather than leaving that to the caller to remember.
   */
  async followerUserIds(playerId: string): Promise<string[]> {
    const rows = await this.prisma.playerFollow.findMany({
      where: {
        playerId,
        user: {
          status: 'active',
          deletedAt: null,
          notificationPreferences: { favouritePlayers: true },
        },
      },
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }
}
