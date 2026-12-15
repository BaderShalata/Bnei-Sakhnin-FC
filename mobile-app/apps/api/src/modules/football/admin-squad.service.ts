import { Injectable } from '@nestjs/common';
import type { PlayerPosition } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { MediaService } from '../media/media.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { SUPPORTED_LOCALES } from '../content/locale';

export interface PlayerTranslationInput {
  locale: string;
  fullName: string;
  shortName: string;
  biography?: string;
}

export interface UpsertPlayerInput {
  slug: string;
  position: PlayerPosition;
  squadNumber?: number;
  nationality?: string;
  heightCm?: number;
  dateOfBirth?: string;
  photoAssetId?: string;
  isActive?: boolean;
  translations: PlayerTranslationInput[];
}

export interface StaffTranslationInput {
  locale: string;
  fullName: string;
  roleName: string;
}

export interface UpsertStaffInput {
  slug: string;
  role: string;
  photoAssetId?: string;
  sortOrder?: number;
  isActive?: boolean;
  translations: StaffTranslationInput[];
}

@Injectable()
export class AdminSquadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
  ) {}

  async list() {
    const rows = await this.prisma.player.findMany({
      orderBy: [{ isActive: 'desc' }, { squadNumber: 'asc' }],
      include: { translations: { select: { locale: true, fullName: true } } },
    });

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      squadNumber: row.squadNumber,
      position: row.position,
      isActive: row.isActive,
      version: row.version,
      // Which languages exist, visible without opening each player — the same affordance
      // the article list has, for the same reason: a gap should be noticed, not discovered.
      locales: row.translations.map((t) => t.locale).sort(),
      name:
        row.translations.find((t) => t.locale === 'ar')?.fullName ??
        row.translations[0]?.fullName ??
        '(unnamed)',
    }));
  }

  async byId(id: string) {
    const row = await this.prisma.player.findUnique({
      where: { id },
      include: { translations: true },
    });
    if (!row) throw AppError.notFound('Player');

    return {
      id: row.id,
      slug: row.slug,
      position: row.position,
      squadNumber: row.squadNumber,
      nationality: row.nationality,
      heightCm: row.heightCm,
      dateOfBirth: row.dateOfBirth?.toISOString().slice(0, 10) ?? null,
      isActive: row.isActive,
      version: row.version,
      photo: row.photoAssetId
        ? { id: row.photoAssetId, ...(await this.media.resolve(row.photoAssetId, 'ar')) }
        : null,
      translations: row.translations.map((t) => ({
        locale: t.locale,
        fullName: t.fullName,
        shortName: t.shortName,
        biography: t.biography,
      })),
    };
  }

  private validate(input: UpsertPlayerInput): void {
    if (input.translations.length === 0) {
      throw AppError.validation('A player needs a name in at least one language');
    }
    for (const t of input.translations) {
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(t.locale)) {
        throw AppError.validation(`Unsupported locale "${t.locale}"`);
      }
      if (!t.fullName.trim() || !t.shortName.trim()) {
        throw AppError.validation(
          `Both a full name and a short name are required for ${t.locale}`,
        );
      }
    }
    if (input.squadNumber !== undefined && (input.squadNumber < 1 || input.squadNumber > 99)) {
      throw AppError.validation('Squad number must be between 1 and 99');
    }
  }

  private async resolvePhoto(assetId: string | undefined): Promise<string | null> {
    if (!assetId) return null;
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id: assetId },
      select: { status: true },
    });
    if (!asset) throw AppError.validation('That photo does not exist');
    if (asset.status !== 'ready') {
      throw AppError.validation('That photo has not finished uploading, or was rejected.');
    }
    return assetId;
  }

  /**
   * Squad numbers must be unique among active players.
   *
   * Two number 9s on a team sheet is not a cosmetic problem: the shirt number is how
   * supporters identify a player, and a duplicate makes the squad list and every match
   * lineup ambiguous. Checked when a number is given, not when an active player keeps theirs:
   * the club website's squad can share one (club-site-import.service.ts), and the website is
   * where that is corrected.
   */
  private async assertNumberFree(
    squadNumber: number | undefined,
    excludePlayerId?: string,
  ): Promise<void> {
    if (squadNumber === undefined) return;
    const clash = await this.prisma.player.findFirst({
      where: {
        squadNumber,
        isActive: true,
        ...(excludePlayerId ? { id: { not: excludePlayerId } } : {}),
      },
      include: { translations: { where: { locale: 'ar' }, select: { fullName: true } } },
    });
    if (clash) {
      throw AppError.conflict(
        `Squad number ${squadNumber} is already worn by ${clash.translations[0]?.fullName ?? clash.slug}`,
      );
    }
  }

  async create(input: UpsertPlayerInput, actorUserId: string) {
    this.validate(input);
    await this.assertNumberFree(input.squadNumber);

    const existing = await this.prisma.player.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (existing) throw AppError.conflict('A player with that slug already exists');

    const club = await this.prisma.team.findFirst({
      where: { isClub: true },
      select: { id: true },
    });
    if (!club) throw AppError.validation('No club team is configured');

    const photoAssetId = await this.resolvePhoto(input.photoAssetId);
    const id = uuidv7();

    await this.prisma.$transaction(async (tx) => {
      await tx.player.create({
        data: {
          id,
          slug: input.slug,
          teamId: club.id,
          position: input.position,
          squadNumber: input.squadNumber ?? null,
          nationality: input.nationality ?? null,
          heightCm: input.heightCm ?? null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          photoAssetId,
          isActive: input.isActive ?? true,
          translations: {
            create: input.translations.map((t) => ({
              locale: t.locale,
              fullName: t.fullName,
              shortName: t.shortName,
              biography: t.biography ?? null,
            })),
          },
        },
      });

      await this.audit.record(
        {
          action: 'player.created',
          entityType: 'player',
          entityId: id,
          actorUserId,
          afterState: { slug: input.slug, squadNumber: input.squadNumber ?? null },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  async update(
    id: string,
    expectedVersion: number,
    input: UpsertPlayerInput,
    actorUserId: string,
  ) {
    this.validate(input);

    const current = await this.prisma.player.findUnique({
      where: { id },
      include: { translations: true },
    });
    if (!current) throw AppError.notFound('Player');
    if (current.version !== expectedVersion) {
      throw AppError.conflict(
        'This player was changed by someone else while you were editing. ' +
          'Reload to see their changes before saving yours.',
      );
    }

    // Only a number being given, or a player coming back into the squad with theirs: the squad
    // read from the club website keeps a shirt two of its players share there (16), and an
    // editor must still be able to save either of them.
    const returning = (input.isActive ?? true) && !current.isActive;
    if ((input.squadNumber ?? null) !== current.squadNumber || returning) {
      await this.assertNumberFree(input.squadNumber, id);
    }
    const photoAssetId = await this.resolvePhoto(input.photoAssetId);

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.player.updateMany({
        where: { id, version: expectedVersion },
        data: {
          slug: input.slug,
          position: input.position,
          squadNumber: input.squadNumber ?? null,
          nationality: input.nationality ?? null,
          heightCm: input.heightCm ?? null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          photoAssetId,
          isActive: input.isActive ?? true,
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw AppError.conflict(
          'This player was changed by someone else. Reload and try again.',
        );
      }

      await tx.playerTranslation.deleteMany({
        where: { playerId: id, locale: { notIn: input.translations.map((t) => t.locale) } },
      });
      for (const t of input.translations) {
        await tx.playerTranslation.upsert({
          where: { playerId_locale: { playerId: id, locale: t.locale } },
          update: {
            fullName: t.fullName,
            shortName: t.shortName,
            biography: t.biography ?? null,
          },
          create: {
            playerId: id,
            locale: t.locale,
            fullName: t.fullName,
            shortName: t.shortName,
            biography: t.biography ?? null,
          },
        });
      }

      await this.audit.record(
        {
          action: 'player.updated',
          entityType: 'player',
          entityId: id,
          actorUserId,
          beforeState: { slug: current.slug, squadNumber: current.squadNumber },
          afterState: { slug: input.slug, squadNumber: input.squadNumber ?? null },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  // ---- Staff -------------------------------------------------------------

  async listStaff() {
    const rows = await this.prisma.staffMember.findMany({
      orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }],
      include: { translations: { select: { locale: true, fullName: true } } },
    });

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      role: row.role,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
      locales: row.translations.map((t) => t.locale).sort(),
      name:
        row.translations.find((t) => t.locale === 'ar')?.fullName ??
        row.translations[0]?.fullName ??
        '(unnamed)',
    }));
  }

  async staffById(id: string) {
    const row = await this.prisma.staffMember.findUnique({
      where: { id },
      include: { translations: true },
    });
    if (!row) throw AppError.notFound('Staff member');

    return {
      id: row.id,
      slug: row.slug,
      role: row.role,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
      // Shaped like the player editor's `photo`, so the admin can pre-fill the upload
      // control with what is already attached rather than making an editor re-upload to
      // change anything else about the record.
      photo: row.photoAssetId
        ? { id: row.photoAssetId, ...(await this.media.resolve(row.photoAssetId, 'ar')) }
        : null,
      translations: row.translations.map((t) => ({
        locale: t.locale,
        fullName: t.fullName,
        roleName: t.roleName,
      })),
    };
  }

  private validateStaff(input: UpsertStaffInput): void {
    if (input.translations.length === 0) {
      throw AppError.validation('A staff member needs a name in at least one language');
    }
    for (const t of input.translations) {
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(t.locale)) {
        throw AppError.validation(`Unsupported locale "${t.locale}"`);
      }
      // The role name is translated separately from the role enum: "Head Coach" and
      // "المدرب الرئيسي" are the same role, and a supporter should read it in their own
      // language rather than an English enum value.
      if (!t.fullName.trim() || !t.roleName.trim()) {
        throw AppError.validation(`Both a name and a role title are required for ${t.locale}`);
      }
    }
  }

  async createStaff(input: UpsertStaffInput, actorUserId: string) {
    this.validateStaff(input);

    const existing = await this.prisma.staffMember.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (existing) throw AppError.conflict('A staff member with that slug already exists');

    const club = await this.prisma.team.findFirst({
      where: { isClub: true },
      select: { id: true },
    });
    if (!club) throw AppError.validation('No club team is configured');

    // Same check as a player photo: an asset that is pending has not been verified and
    // one that was rejected is already deleted from storage, so attaching either would put
    // a broken or unvetted image on the club page.
    const photoAssetId = await this.resolvePhoto(input.photoAssetId);

    const id = uuidv7();
    await this.prisma.$transaction(async (tx) => {
      await tx.staffMember.create({
        data: {
          id,
          slug: input.slug,
          teamId: club.id,
          role: input.role as never,
          photoAssetId,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
          translations: {
            create: input.translations.map((t) => ({
              locale: t.locale,
              fullName: t.fullName,
              roleName: t.roleName,
            })),
          },
        },
      });
      await this.audit.record(
        {
          action: 'staff.created',
          entityType: 'staff_member',
          entityId: id,
          actorUserId,
          afterState: { slug: input.slug, role: input.role },
        },
        tx,
      );
    });

    return this.staffById(id);
  }

  async updateStaff(id: string, input: UpsertStaffInput, actorUserId: string) {
    this.validateStaff(input);

    const current = await this.prisma.staffMember.findUnique({ where: { id } });
    if (!current) throw AppError.notFound('Staff member');

    const photoAssetId = await this.resolvePhoto(input.photoAssetId);

    await this.prisma.$transaction(async (tx) => {
      await tx.staffMember.update({
        where: { id },
        data: {
          slug: input.slug,
          role: input.role as never,
          photoAssetId,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
      });

      // Replace the translation set wholesale, so removing a language removes it.
      await tx.staffMemberTranslation.deleteMany({
        where: {
          staffMemberId: id,
          locale: { notIn: input.translations.map((t) => t.locale) },
        },
      });
      for (const t of input.translations) {
        await tx.staffMemberTranslation.upsert({
          where: { staffMemberId_locale: { staffMemberId: id, locale: t.locale } },
          update: { fullName: t.fullName, roleName: t.roleName },
          create: {
            staffMemberId: id,
            locale: t.locale,
            fullName: t.fullName,
            roleName: t.roleName,
          },
        });
      }

      await this.audit.record(
        {
          action: 'staff.updated',
          entityType: 'staff_member',
          entityId: id,
          actorUserId,
          beforeState: { slug: current.slug, role: current.role },
          afterState: { slug: input.slug, role: input.role },
        },
        tx,
      );
    });

    return this.staffById(id);
  }
}
