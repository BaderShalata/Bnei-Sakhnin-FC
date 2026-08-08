import { Injectable } from '@nestjs/common';

import { AppError } from '@/shared/errors/error-codes';

export interface WalletPassInput {
  ticketId: string;
  matchLabel: string;
  kickoffAt: string;
  typeName: string;
  serial: string;
}

export interface WalletPassFile {
  contentType: string;
  filename: string;
  body: Buffer;
}

/**
 * The seam where Apple and Google Wallet passes are produced.
 *
 * Both platforms need credentials only the club can obtain — an Apple Pass Type ID
 * certificate and a Google Wallet issuer account (IMPLEMENTATION_PLAN §3.2, lead time
 * measured in weeks). Until those exist, generating a pass is not possible even in
 * principle: a .pkpass is a signed archive, and there is nothing to sign with.
 *
 * So the engineering that CAN exist without them is this seam and its honest default.
 * The endpoint, the ownership check, the refusal for a voided ticket — all real and
 * tested now. When the certificates arrive, a signing implementation replaces
 * `UnconfiguredWalletPassProvider` behind this interface and nothing above it changes.
 */
export abstract class WalletPassProvider {
  abstract apple(input: WalletPassInput): Promise<WalletPassFile>;
  abstract google(input: WalletPassInput): Promise<{ saveUrl: string }>;

  /** False until real credentials are configured; the endpoint answers 503, honestly. */
  abstract get configured(): boolean;
}

@Injectable()
export class UnconfiguredWalletPassProvider extends WalletPassProvider {
  override get configured(): boolean {
    return false;
  }

  private refusal(): Error {
    // SERVICE_UNAVAILABLE, not NOT_FOUND: the feature exists and the ticket exists; what
    // is missing is configuration. A 404 here would send a developer hunting a routing
    // bug, and a supporter's app should show "not available yet", not "no such ticket".
    return AppError.unavailable(
      'Wallet passes are not available yet — the club has not completed pass signing setup.',
    );
  }

  // A rejection, not a synchronous throw: a method typed as returning a promise that
  // throws before producing one is the kind of half-truth that makes callers' error
  // handling lie.
  override apple(): Promise<WalletPassFile> {
    return Promise.reject(this.refusal());
  }

  override google(): Promise<{ saveUrl: string }> {
    return Promise.reject(this.refusal());
  }
}
