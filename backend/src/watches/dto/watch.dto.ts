import { ApiProperty } from '@nestjs/swagger';

export class WatchSellerDto {
  @ApiProperty({ description: 'Seller user id (UUID)' })
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty({
    required: false,
    description: 'Dealer location shown on the watch detail page',
    example: 'Geneva, Switzerland',
  })
  location?: string | null;

  @ApiProperty({
    required: false,
    description:
      'Dealer verification state used for the badge on the detail page',
    example: 'VERIFIED',
  })
  kycStatus?: string;
}

export class WatchPassportRefDto {
  @ApiProperty({ description: 'Passport id (UUID)' })
  id: string;

  @ApiProperty({
    description:
      'Passport serial number — public lookup key for `GET /passport/by-serial/:serial`',
  })
  serialNumber: string;
}

export class WatchDto {
  @ApiProperty({ description: 'Watch id (UUID)' })
  id: string;

  @ApiProperty({
    description: 'Human-readable slug, dual-resolvable by `GET /watches/:id`',
    example: 'rolex-submariner-date-ref-126610ln',
  })
  slug: string;

  @ApiProperty({ example: '126610LN' })
  referenceNumber: string;

  @ApiProperty({ example: 'Rolex' })
  brand: string;

  @ApiProperty({ example: 'Submariner Date' })
  model: string;

  @ApiProperty({
    description: 'Asking price in USD (gross). Commission is 7%.',
  })
  askingPrice: number;

  @ApiProperty({
    enum: ['NEW_UNWORN', 'MINT', 'EXCELLENT', 'GOOD', 'FAIR'],
  })
  condition: string;

  @ApiProperty({
    example: 2021,
    required: false,
    description: 'Year of production (issue #65).',
  })
  yearOfProduction?: number | null;

  @ApiProperty({ example: 'Steel', required: false })
  caseMaterial?: string | null;

  @ApiProperty({ example: 'Steel', required: false })
  braceletMaterial?: string | null;

  @ApiProperty({ example: '41mm', required: false })
  caseDiameter?: string | null;

  @ApiProperty({ example: 'Black ceramic', required: false })
  bezelMaterial?: string | null;

  @ApiProperty({ example: '300m / 30atm', required: false })
  waterResistance?: string | null;

  @ApiProperty({ example: 'Black', required: false })
  dialColor?: string | null;

  @ApiProperty({ example: 'Automatic', required: false })
  movement?: string | null;

  @ApiProperty({ example: '70h', required: false })
  powerReserve?: string | null;

  @ApiProperty({ example: 'Cal. 3230', required: false })
  caliber?: string | null;

  @ApiProperty({
    example: true,
    required: false,
    description: 'Whether the original box and papers ship with the watch.',
  })
  boxAndPapers?: boolean;

  @ApiProperty({ type: [String], description: 'Image URLs' })
  photos: string[];

  @ApiProperty({ description: 'Watch serial number / passport fingerprint' })
  serialNumber: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;

  @ApiProperty({ type: WatchSellerDto })
  seller: WatchSellerDto;

  @ApiProperty({ type: WatchPassportRefDto, nullable: true })
  passport: WatchPassportRefDto | null;

  @ApiProperty({
    enum: ['AVAILABLE', 'IN_TRADE', 'SOLD'],
    description: 'Derived from the watch trade history',
  })
  status: 'AVAILABLE' | 'IN_TRADE' | 'SOLD';

  @ApiProperty({ description: 'True when the watch can be bought' })
  available: boolean;
}

export class WatchListMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 12 })
  limit: number;

  @ApiProperty({ description: 'Total number of watches matching the query' })
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  hasNext: boolean;

  @ApiProperty()
  hasPrev: boolean;
}

export class WatchListResponseDto {
  @ApiProperty({ type: [WatchDto] })
  data: WatchDto[];

  @ApiProperty({ type: WatchListMetaDto })
  meta: WatchListMetaDto;
}

export class CreateWatchResponseDto extends WatchDto {}
