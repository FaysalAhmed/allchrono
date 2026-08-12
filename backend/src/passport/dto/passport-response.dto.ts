import { ApiProperty } from '@nestjs/swagger';

export class LedgerEntryDto {
  @ApiProperty({ description: 'Ledger entry id (UUID)' })
  id: string;

  @ApiProperty({
    description:
      'Entry type. e.g. AUTHENTICATED, SERVICED, TRANSFERRED, REFUNDED',
    example: 'AUTHENTICATED',
  })
  type: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Canonical JSON payload hashed into `thisHash`',
  })
  payload: Record<string, unknown>;

  @ApiProperty({ description: 'SHA-256 of the previous entry' })
  prevHash: string;

  @ApiProperty({ description: 'SHA-256 of this entry (canonical JSON)' })
  thisHash: string;

  @ApiProperty({ description: 'Public key / identity that signed the entry' })
  signer: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

export class PassportPaginationDto {
  @ApiProperty()
  total: number;

  @ApiProperty({ example: 0 })
  offset: number;

  @ApiProperty({ example: 20 })
  limit: number;
}

export class PassportResponseDto {
  @ApiProperty({ description: 'Passport serial — public lookup key' })
  serial: string;

  @ApiProperty({
    description:
      'Whether the entire hash chain verified on read. Tampered rows return `false`, never an error.',
  })
  verified: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Current owner (user id)',
  })
  currentOwnerId: string | null;

  @ApiProperty({
    type: [LedgerEntryDto],
    description: 'Append-only ledger entries (page)',
  })
  entries: LedgerEntryDto[];

  @ApiProperty({ type: PassportPaginationDto })
  pagination: PassportPaginationDto;
}
