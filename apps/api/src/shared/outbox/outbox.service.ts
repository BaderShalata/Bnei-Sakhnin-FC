import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';

/** Topics the relay knows how to dispatch. */
export const OUTBOX_TOPICS = {
  EMAIL_VERIFICATION: 'email.verification',
  EMAIL_DUPLICATE_REGISTRATION: 'email.duplicate_registration',
  PASSWORD_RESET: 'email.password_reset',
  /// Sent *after* a password changes, on the address that changed it. If it was not them,
  /// this is the message that lets them ring the club.
  PASSWORD_CHANGED: 'email.password_changed',
} as const;

export type OutboxTopic = (typeof OUTBOX_TOPICS)[keyof typeof OUTBOX_TOPICS];

export interface EmailVerificationPayload {
  to: string;
  locale: 'ar' | 'he' | 'en';
  token: string;
}

export interface DuplicateRegistrationPayload {
  to: string;
  locale: 'ar' | 'he' | 'en';
}

export interface PasswordResetPayload {
  to: string;
  locale: 'ar' | 'he' | 'en';
  token: string;
}

export interface PasswordChangedPayload {
  to: string;
  locale: 'ar' | 'he' | 'en';
}

/**
 * Transactional outbox (docs/ARCHITECTURE.md §8.4).
 *
 * `enqueue` takes the transaction client, and that is the entire point: the message is
 * written in the same transaction as the change that caused it. If the transaction rolls
 * back, the message vanishes with it — no email for a registration that never happened.
 * If it commits, the message is durably stored — no lost email for a registration that
 * did.
 *
 * Sending directly after `await tx.commit()` looks equivalent and is not: the process can
 * die in the gap, and the email is then lost with no record that it was owed.
 */
@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  async enqueue(
    topic: OutboxTopic,
    payload: Prisma.InputJsonValue,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.outboxMessage.create({
      data: { id: uuidv7(), topic, payload },
    });
  }
}
