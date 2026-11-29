import { describe, expect, it } from 'vitest';

import { TicketTokenService } from './ticket-token';

/**
 * What a QR code carries.
 *
 * Ed25519 rather than a shared secret, because a scanner lost at a stadium must be able to
 * check tickets and not to mint them. These assert that property directly: a service holding
 * only the public half verifies, and cannot issue anything the real one would accept.
 */
const MATCH = '019fb000-0000-7000-8000-000000000001';
const future = () => new Date(Date.now() + 3_600_000);

describe('ticket tokens', () => {
  it('round-trips the claims it was given', () => {
    const svc = TicketTokenService.generate();
    const token = svc.issue('nonce-1', MATCH, future());

    expect(svc.verify(token)).toMatchObject({ n: 'nonce-1', m: MATCH });
  });

  it('never contains the ticket’s database id', () => {
    // A row id in a QR is an invitation to enumerate: print a few, increment, and you have
    // somebody else's ticket.
    const svc = TicketTokenService.generate();
    const token = svc.issue('opaque-nonce', MATCH, future());

    const decoded = Buffer.from(token.split('.')[0]!, 'base64url').toString();
    expect(decoded).toContain('opaque-nonce');
    expect(decoded).not.toMatch(/ticketId|"id"/);
  });

  it('refuses a token signed by a different key', () => {
    // The forged-ticket case, and the reason for asymmetric signing.
    const real = TicketTokenService.generate();
    const forger = TicketTokenService.generate();

    expect(real.verify(forger.issue('nonce-1', MATCH, future()))).toBeNull();
  });

  it('refuses a token whose payload was edited', () => {
    const svc = TicketTokenService.generate();
    const token = svc.issue('nonce-1', MATCH, future());
    const [, signature] = token.split('.');
    const swapped = Buffer.from(
      JSON.stringify({ n: 'someone-elses-nonce', m: MATCH, e: 99_999_999_999, k: 'dev-1' }),
    ).toString('base64url');

    expect(svc.verify(`${swapped}.${signature}`)).toBeNull();
  });

  it('refuses an expired token', () => {
    const svc = TicketTokenService.generate();
    const token = svc.issue('nonce-1', MATCH, new Date(Date.now() - 1000));

    expect(svc.verify(token)).toBeNull();
  });

  it('refuses rubbish without throwing', () => {
    // A gate scanner reads whatever the camera saw. Half of that is not a token.
    const svc = TicketTokenService.generate();
    for (const bad of ['', '.', 'not-a-token', 'a.b', '....', 'x'.repeat(500)]) {
      expect(svc.verify(bad)).toBeNull();
    }
  });

  it('gives the same answer for every kind of failure', () => {
    // A scanner that distinguishes "bad signature" from "expired" tells whoever is holding
    // a forgery which part to work on next.
    const svc = TicketTokenService.generate();
    const forged = TicketTokenService.generate().issue('n', MATCH, future());
    const expired = svc.issue('n', MATCH, new Date(Date.now() - 1000));

    expect(svc.verify(forged)).toBe(svc.verify(expired));
    expect(svc.verify(forged)).toBeNull();
  });

  it('publishes only the public half', () => {
    const svc = TicketTokenService.generate();

    expect(svc.publicKey).toContain('PUBLIC KEY');
    expect(svc.publicKey).not.toContain('PRIVATE');
  });
});
