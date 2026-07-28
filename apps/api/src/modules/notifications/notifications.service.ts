import { Injectable, Logger } from '@nestjs/common';
import type { DevicePlatform } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';

export interface Preferences {
  news: boolean;
  matches: boolean;
  goals: boolean;
  tickets: boolean;
  store: boolean;
  community: boolean;
  favouritePlayers: boolean;
  marketing: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async preferences(userId: string): Promise<Preferences> {
    // Created on demand rather than assumed to exist. A user who registered before this
    // table did — or through a path that skipped it — must still be able to open the
    // settings screen instead of meeting an error.
    const row = await this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { id: uuidv7(), userId },
    });

    return {
      news: row.news,
      matches: row.matches,
      goals: row.goals,
      tickets: row.tickets,
      store: row.store,
      community: row.community,
      favouritePlayers: row.favouritePlayers,
      marketing: row.marketing,
      quietHoursStart: row.quietHoursStart,
      quietHoursEnd: row.quietHoursEnd,
    };
  }

  async updatePreferences(
    userId: string,
    patch: Partial<Preferences>,
  ): Promise<Preferences> {
    for (const field of ['quietHoursStart', 'quietHoursEnd'] as const) {
      const value = patch[field];
      if (value !== undefined && value !== null && !HHMM.test(value)) {
        throw AppError.validation(`${field} must be a 24-hour time such as 22:00`);
      }
    }

    // Quiet hours are all-or-nothing. One end without the other describes no window at
    // all, and silently keeping the old other end would produce a window the supporter
    // never chose.
    const startGiven = patch.quietHoursStart !== undefined;
    const endGiven = patch.quietHoursEnd !== undefined;
    if (startGiven !== endGiven) {
      throw AppError.validation('Set both ends of quiet hours, or clear both');
    }

    await this.prisma.notificationPreference.upsert({
      where: { userId },
      update: patch,
      create: { id: uuidv7(), userId, ...patch },
    });

    return this.preferences(userId);
  }

  /**
   * Register or refresh a device.
   *
   * Keyed on the device identifier, so reinstalling or reopening the app updates the row
   * rather than accumulating a new one per launch — a table of stale tokens is how a
   * supporter ends up receiving the same goal alert four times.
   */
  async registerDevice(
    userId: string,
    input: {
      deviceIdentifier: string;
      platform: DevicePlatform;
      fcmToken?: string;
      appVersion?: string;
      osVersion?: string;
      timezone?: string;
    },
  ): Promise<{ id: string }> {
    // A token can only belong to one installation. If it reappears against a different
    // device row — the OS reassigned it, or an account was switched — the old holder must
    // lose it, or notifications for this user go to a device they no longer use.
    if (input.fcmToken) {
      await this.prisma.device.updateMany({
        where: { fcmToken: input.fcmToken, deviceIdentifier: { not: input.deviceIdentifier } },
        data: { fcmToken: null },
      });
    }

    const existing = await this.prisma.device.findFirst({
      where: { deviceIdentifier: input.deviceIdentifier, userId },
      select: { id: true },
    });

    const data = {
      platform: input.platform,
      fcmToken: input.fcmToken ?? null,
      appVersion: input.appVersion ?? null,
      osVersion: input.osVersion ?? null,
      timezone: input.timezone ?? 'Asia/Jerusalem',
      lastSeenAt: new Date(),
    };

    if (existing) {
      await this.prisma.device.update({ where: { id: existing.id }, data });
      return { id: existing.id };
    }

    const created = await this.prisma.device.create({
      data: { id: uuidv7(), userId, deviceIdentifier: input.deviceIdentifier, ...data },
    });
    return { id: created.id };
  }

  /**
   * Detach a device on sign-out.
   *
   * The token is cleared rather than the row deleted, so the device history survives while
   * the delivery route does not. This is not housekeeping: on a shared phone, leaving the
   * token attached sends the next person's notifications — including ticket and order
   * alerts — to the previous account holder.
   */
  async detachDevice(userId: string, deviceIdentifier: string): Promise<void> {
    const result = await this.prisma.device.updateMany({
      where: { userId, deviceIdentifier },
      data: { fcmToken: null },
    });
    this.logger.debug({ userId, detached: result.count }, 'Device detached on sign-out');
  }

  async listDevices(userId: string) {
    const rows = await this.prisma.device.findMany({
      where: { userId },
      orderBy: { lastSeenAt: 'desc' },
      select: {
        id: true,
        platform: true,
        appVersion: true,
        osVersion: true,
        lastSeenAt: true,
        fcmToken: true,
      },
    });
    return rows.map((row) => ({
      id: row.id,
      platform: row.platform,
      appVersion: row.appVersion,
      osVersion: row.osVersion,
      lastSeenAt: row.lastSeenAt.toISOString(),
      // The token itself is never returned. It is a delivery credential, and the client
      // only needs to know whether notifications are currently reachable.
      notificationsEnabled: row.fcmToken !== null,
    }));
  }
}
