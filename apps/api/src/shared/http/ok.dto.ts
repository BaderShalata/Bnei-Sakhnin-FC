import { ApiProperty } from '@nestjs/swagger';

/**
 * The acknowledgement shape for endpoints whose success has no payload — mutations that
 * either happened or threw. One class rather than one per module, so the contract says
 * `OkDto` everywhere instead of thirty structurally identical anonymous objects.
 */
export class OkDto {
  @ApiProperty() ok!: boolean;
}
