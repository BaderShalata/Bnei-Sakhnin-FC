import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import { AppError } from '@/shared/errors/error-codes';
import { ScannerDeviceService } from './scanner-device.service';

export const SCANNER_DEVICE_HEADER = 'x-scanner-device';

export interface ScannerRequest {
  headers: Record<string, string | string[] | undefined>;
  scannerDevice?: { id: string; label: string };
}

/**
 * Requires an enrolled, unrevoked device on top of the operator's session.
 *
 * The acceptance criterion this exists for is one line long — "a revoked scanner device
 * cannot validate" — and it is the difference between a lost handset being a phone call and
 * a lost handset being a match-day incident. A session alone cannot deliver it: scanner
 * accounts are shared across a turnstile team, so disabling the account to deal with one
 * missing phone closes every gate.
 *
 * Runs after the global authorisation guard, so a caller has already been shown to hold
 * `ticket.scan`. Both must pass. Neither substitutes for the other.
 */
@Injectable()
export class ScannerDeviceGuard implements CanActivate {
  constructor(private readonly devices: ScannerDeviceService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ScannerRequest>();
    const header = request.headers[SCANNER_DEVICE_HEADER];
    const token = Array.isArray(header) ? header[0] : header;

    if (!token) {
      throw AppError.forbidden('This scanner is not enrolled.');
    }

    const device = await this.devices.authenticate(token);
    // One message for unknown and for revoked. Whoever is holding a device that has been
    // revoked does not need to be told which of the two it is.
    if (!device) {
      throw AppError.forbidden('This scanner is not enrolled.');
    }

    request.scannerDevice = device;
    return true;
  }
}
