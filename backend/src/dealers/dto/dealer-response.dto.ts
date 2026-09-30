import { ApiProperty } from '@nestjs/swagger';

export class DealerListItemDto {
  @ApiProperty({ description: 'Dealer user id (UUID)' })
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty({ nullable: true })
  location: string | null;

  @ApiProperty({ nullable: true })
  bio: string | null;

  @ApiProperty({ example: 'VERIFIED' })
  kycStatus: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ description: 'Number of watches listed by this dealer' })
  watchCount: number;
}

export class DealerListMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 12 })
  limit: number;

  @ApiProperty({ description: 'Total number of dealers matching the query' })
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  hasNext: boolean;

  @ApiProperty()
  hasPrev: boolean;
}

export class DealerListResponseDto {
  @ApiProperty({ type: [DealerListItemDto] })
  data: DealerListItemDto[];

  @ApiProperty({ type: DealerListMetaDto })
  meta: DealerListMetaDto;
}

export class DealerStatsDto {
  @ApiProperty({ description: 'Total trades completed by this dealer' })
  totalTrades: number;

  @ApiProperty({ description: 'Trades where the dealer shipped the watch' })
  shippedTrades: number;

  @ApiProperty({
    description:
      'Percentage of shipped trades dispatched within SLA deadline (null if no shipped trades)',
    nullable: true,
  })
  slaComplianceRate: number | null;
}

export class DealerDetailDto extends DealerListItemDto {
  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        brand: { type: 'string' },
        model: { type: 'string' },
        askingPrice: { type: 'number' },
        status: { type: 'string' },
      },
    },
    description: "Dealer's active watch listings",
  })
  watches: unknown[];

  @ApiProperty({ type: DealerStatsDto })
  stats: DealerStatsDto;
}
