import { ApiProperty } from '@nestjs/swagger';

/**
 * Response models for the gate.
 *
 * `ScanOutcomeDto` flattens the service's discriminated union: `result` says which case,
 * and only that case's fields are present. OpenAPI can express this as `oneOf`, but a
 * flattened shape with a documented discriminator is what the scanner app actually
 * parses, and a schema that mirrors the parser beats one that mirrors the type theory.
 */
export class ScanOutcomeDto {
  @ApiProperty({
    enum: [
      'admitted',
      'already_used',
      'invalid',
      'wrong_match',
      'refunded',
      'manual_override',
    ],
  })
  result!: string;

  /** admitted only */
  @ApiProperty({ required: false })
  ticketId?: string;

  /** admitted only */
  @ApiProperty({ required: false })
  typeKey?: string;

  /** already_used only — when and where the first admission happened. */
  @ApiProperty({ required: false })
  usedAt?: string;

  @ApiProperty({ required: false, nullable: true, type: String })
  gate?: string | null;

  /** manual_override only */
  @ApiProperty({ required: false })
  reason?: string;
}

export class ScanConflictDto {
  @ApiProperty() firstUsedAt!: string;

  @ApiProperty({ nullable: true, type: String })
  firstGate!: string | null;
}

export class ReconciledScanDto {
  @ApiProperty() clientScanId!: string;
  @ApiProperty() result!: string;

  /** Set when the server disagreed with the gate: the device admitted, somebody was first. */
  @ApiProperty({ required: false, type: ScanConflictDto })
  conflict?: ScanConflictDto;
}

export class ManifestDto {
  @ApiProperty() matchId!: string;
  @ApiProperty() issuedAt!: string;
  @ApiProperty() publicKey!: string;

  /** Truncated hashes — which tickets exist, never who holds them. */
  @ApiProperty({ type: [String] })
  hashes!: string[];
}

export class GateCountDto {
  @ApiProperty({ nullable: true, type: String })
  gate!: string | null;

  @ApiProperty() result!: string;
  @ApiProperty() count!: number;
}

export class ScanSummaryDto {
  @ApiProperty() matchId!: string;
  @ApiProperty() issued!: number;
  @ApiProperty() admitted!: number;

  @ApiProperty({ type: [GateCountDto] })
  byGate!: GateCountDto[];
}
