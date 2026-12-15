import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { SquadService, type Photo } from './squad.service';

export interface FollowedPlayer {
  slug: string;
  fullName: string;
  shortName: string;
  squadNumber: number | null;
  position: string;
  detailedPosition: string | null;
  photo: Photo | null;
  kitPhoto: boolean;
  appearances: number;
  goals: number;
  assists: number;
  locale: string;
  isFallbackLocale: boolean;
}

@Injectable()
export class FollowsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly squad: SquadService,
  ) {}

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

  /**
   * The players a supporter follows, newest follow first, each as the squad shows them
   * (SquadService.views): the same name, photo and season figures as the squad screen, so the
   * two never disagree.
   */
  async list(userId: string, locale: string): Promise<FollowedPlayer[]> {
    const rows = await this.prisma.playerFollow.findMany({
      where: { userId, player: { isActive: true } },
      orderBy: { createdAt: 'desc' },
      include: { player: { include: { translations: true } } },
    });

    const views = await this.squad.views(
      rows.map((row) => row.player),
      locale,
    );
    return views.flatMap<FollowedPlayer>((view) =>
      view
        ? [
            {
              slug: view.slug,
              fullName: view.fullName,
              shortName: view.shortName,
              squadNumber: view.squadNumber,
              position: view.position,
              detailedPosition: view.detailedPosition,
              photo: view.photo,
              kitPhoto: view.kitPhoto,
              appearances: view.appearances,
              goals: view.goals,
              assists: view.assists,
              locale: view.locale,
              isFallbackLocale: view.isFallbackLocale,
            },
          ]
        : [],
    );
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
