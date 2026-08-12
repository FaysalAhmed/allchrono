import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const TRADE_STATES = [
  'DRAFT',
  'PENDING_AUTH',
  'AUTH_PASSED',
  'AUTH_FAILED',
  'ESCROW_FUNDED',
  'SHIPPED',
  'DELIVERED',
  'DISPUTED',
  'RELEASED',
  'REFUNDED_PRE_SHIP',
  'REFUNDED_POST_DELIVERY',
  'EXPIRED',
  'CANCELLED',
  'LOST_IN_TRANSIT',
] as const;

export class TradeWatchDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  referenceNumber: string;

  @ApiProperty()
  brand: string;

  @ApiProperty()
  model: string;

  @ApiProperty()
  serialNumber: string;

  @ApiPropertyOptional()
  condition?: string;

  @ApiProperty({ type: [String] })
  photos: string[];

  @ApiPropertyOptional({ description: 'Passport id (UUID)' })
  passportId?: string;
}

export class TradePartyDto {
  @ApiProperty({ description: 'User id (UUID)' })
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;
}

export class AuthReportDto {
  @ApiProperty({ enum: ['PASS', 'FAIL', 'INCONCLUSIVE'] })
  verdict: string;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

/**
 * Trade response. The shape is a **role projection**: which financial fields
 * are present depends on the caller (`projection`).
 *
 * - SELLER: adds `commission`, `netPayout`, `shipmentSlaDeadline`
 * - BUYER: adds `buyerFundedAmount`, `disputeDeadline`
 * - ADMIN: adds all of the above
 */
export class TradeDto {
  @ApiProperty({ description: 'Trade id (UUID)' })
  id: string;

  @ApiProperty({ enum: TRADE_STATES })
  state: string;

  @ApiProperty({ type: TradeWatchDto })
  watch: TradeWatchDto;

  @ApiProperty({ type: TradePartyDto })
  seller: TradePartyDto;

  @ApiProperty({ type: TradePartyDto })
  buyer: TradePartyDto;

  @ApiProperty({ description: 'Gross price in USD (commission is 7%)' })
  grossPrice: number;

  @ApiProperty({ type: String, nullable: true })
  trackingNumber: string | null;

  @ApiProperty({ type: String, nullable: true })
  disputeReason: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  shippedAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deliveredAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  releasedAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;

  @ApiProperty({ type: AuthReportDto, nullable: true })
  authReport: AuthReportDto | null;

  @ApiPropertyOptional({
    enum: ['SELLER', 'BUYER', 'ADMIN'],
    description: 'Which role projection was served',
  })
  projection?: 'SELLER' | 'BUYER' | 'ADMIN';

  @ApiPropertyOptional({
    description: 'Seller only — 7% commission in USD',
  })
  commission?: number;

  @ApiPropertyOptional({ description: 'Seller only — net payout in USD' })
  netPayout?: number;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Seller only — shipment SLA deadline',
  })
  shipmentSlaDeadline?: Date | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Auth verdict (PASS/FAIL/INCONCLUSIVE)',
  })
  authVerdict?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Auth report notes',
  })
  authNotes?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Buyer only — amount funded into escrow',
  })
  buyerFundedAmount?: number | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Buyer only — dispute window deadline',
  })
  disputeDeadline?: Date | null;
}
