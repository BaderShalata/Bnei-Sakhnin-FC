import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

import { loadEnv } from '@/config/env';
import {
  renderDuplicateRegistrationEmail,
  renderPasswordChangedEmail,
  renderPasswordResetEmail,
  renderVerificationEmail,
  type Locale,
  type RenderedEmail,
} from './mail.templates';

/**
 * SMTP delivery.
 *
 * Locally this points at Mailpit, which accepts everything and delivers nothing — so a
 * development machine physically cannot email a real supporter, no matter what address a
 * seed script or a test fixture contains.
 *
 * This service only sends. It has no retry logic and no queue, because delivery is driven
 * by the outbox relay, which owns retries and backoff. Putting retries in both places
 * would mean a transient failure is retried multiplicatively.
 */
@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly env = loadEnv();
  private readonly transport: Transporter;

  constructor() {
    this.transport = createTransport({
      host: this.env.SMTP_HOST,
      port: this.env.SMTP_PORT,
      // Mailpit speaks plain SMTP on 1025. Anything on 465 is implicit TLS; everything
      // else upgrades via STARTTLS where the server offers it.
      secure: this.env.SMTP_PORT === 465,
      ...(this.env.NODE_ENV === 'development' ? { ignoreTLS: true } : {}),
    });
  }

  async send(to: string, email: RenderedEmail): Promise<void> {
    await this.transport.sendMail({
      from: this.env.SMTP_FROM,
      to,
      subject: email.subject,
      text: email.text,
      html: email.html,
    });
    // The address is not logged: recipient addresses in logs are exactly the sort of
    // personal data that ends up in an aggregator with a long retention policy.
    this.logger.debug({ subject: email.subject }, 'Email sent');
  }

  async sendVerification(to: string, locale: Locale, token: string): Promise<void> {
    const url = `${this.env.API_PUBLIC_URL}/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`;
    await this.send(to, renderVerificationEmail(locale, url));
  }

  async sendDuplicateRegistrationNotice(to: string, locale: Locale): Promise<void> {
    await this.send(to, renderDuplicateRegistrationEmail(locale));
  }

  /**
   * The reset link.
   *
   * Points at the **app**, not the API. A password form served by the API would be a second
   * place that renders a password field and a second thing to keep out of a phishing kit; the
   * app already has one, and a deep link hands the token to it.
   */
  async sendPasswordReset(to: string, locale: Locale, token: string): Promise<void> {
    const url = `${this.env.APP_PUBLIC_URL}/reset-password?token=${encodeURIComponent(token)}`;
    await this.send(to, renderPasswordResetEmail(locale, url));
  }

  async sendPasswordChangedNotice(to: string, locale: Locale): Promise<void> {
    await this.send(to, renderPasswordChangedEmail(locale));
  }

  /** Used by the readiness probe — a dead SMTP server should be visible, not silent. */
  async verifyConnection(): Promise<boolean> {
    try {
      await this.transport.verify();
      return true;
    } catch (error) {
      this.logger.error({ err: error }, 'SMTP verification failed');
      return false;
    }
  }

  onModuleDestroy(): void {
    this.transport.close();
  }
}
