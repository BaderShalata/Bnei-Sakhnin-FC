import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface CheckoutSession {
  reference: string;
  /** Where the supporter is sent to pay. */
  redirectUrl: string;
}

export interface WebhookPayload {
  eventId: string;
  reference: string;
  outcome: 'captured' | 'failed';
  amountMinor: number;
  cardBrand?: string;
  cardLastFour?: string;
}

/**
 * The payment provider seam.
 *
 * A mock ships from day one so the whole flow — hold, checkout, webhook, tickets — is
 * testable before merchant onboarding completes. That is not a convenience: onboarding takes
 * weeks and calendar-driven work must not block the code that depends on it.
 *
 * **No card data ever reaches this system.** The provider hosts the form; what comes back is
 * a reference and the two fields a receipt needs.
 */
export abstract class PaymentProvider {
  abstract readonly name: string;
  abstract createSession(orderId: string, amountMinor: number): Promise<CheckoutSession>;
  /** Verifies the signature *before* the body is parsed. */
  abstract verify(rawBody: string, signature: string): WebhookPayload | null;
}

export class MockPaymentProvider extends PaymentProvider {
  readonly name = 'mock';

  constructor(private readonly secret: string) {
    super();
  }

  createSession(orderId: string, _amountMinor: number): Promise<CheckoutSession> {
    const reference = `mock_${randomBytes(12).toString('hex')}`;
    return Promise.resolve({
      reference,
      redirectUrl: `/mock-checkout/${reference}?order=${orderId}`,
    });
  }

  /** Signs a body the way the provider would. Used by tests and the local mock flow. */
  sign(rawBody: string): string {
    return createHmac('sha256', this.secret).update(rawBody).digest('hex');
  }

  verify(rawBody: string, signature: string): WebhookPayload | null {
    const expected = this.sign(rawBody);
    // Constant-time, and length-checked first because timingSafeEqual throws on a mismatch
    // rather than returning false — and the throw itself would be the timing signal.
    if (signature.length !== expected.length) return null;
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;

    try {
      const parsed = JSON.parse(rawBody) as Partial<WebhookPayload>;
      if (
        typeof parsed.eventId !== 'string' ||
        typeof parsed.reference !== 'string' ||
        typeof parsed.amountMinor !== 'number' ||
        (parsed.outcome !== 'captured' && parsed.outcome !== 'failed')
      ) {
        return null;
      }
      return parsed as WebhookPayload;
    } catch {
      // Signed but unparseable. Treated as a forgery rather than an error, because a valid
      // signature over rubbish means the secret is doing something unexpected either way.
      return null;
    }
  }
}
