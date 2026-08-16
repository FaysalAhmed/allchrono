import { ApiProperty } from '@nestjs/swagger';

export class WatchSellerDto {
  @ApiProperty({ description: 'Seller user id (UUID)' })
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty({
    description: 'Seller KYC status — used for the verified-dealer badge',
    example: 'VERIFIED',
  })
  kycStatus: string;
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

  @ApiProperty({ type: [String], description: 'Image URLs' })
  photos: string[];

  @ApiProperty({ description: 'Watch serial number / passport fingerprint' })
  serialNumber: string;

  @ApiProperty({ description: 'Year the watch was produced', nullable: true })
  yearOfProduction: number | null;

  @ApiProperty({
    description: 'Case material',
    example: 'Stainless steel',
    nullable: true,
  })
  caseMaterial: string | null;

  @ApiProperty({
    description: 'Bracelet material',
    example: 'Stainless steel',
    nullable: true,
  })
  braceletMaterial: string | null;

  @ApiProperty({
    description: 'Case diameter',
    example: '41 mm',
    nullable: true,
  })
  caseDiameter: string | null;

  @ApiProperty({
    description: 'Whether the watch ships with original box and papers',
    nullable: true,
  })
  boxAndPapers: boolean | null;

  @ApiProperty({
    description: 'Movement type',
    example: 'Automatic',
    nullable: true,
  })
  movement: string | null;

  @ApiProperty({
    description: 'Caliber number',
    example: '3235',
    nullable: true,
  })
  caliber: string | null;

  @ApiProperty({
    description: 'Power reserve',
    example: '70 hours',
    nullable: true,
  })
  powerReserve: string | null;

  @ApiProperty({ description: 'Bezel', example: 'Ceramic', nullable: true })
  bezel: string | null;

  @ApiProperty({
    description: 'Water resistance',
    example: '300 m',
    nullable: true,
  })
  waterResistance: string | null;

  @ApiProperty({ description: 'Dial color', example: 'Black', nullable: true })
  dialColor: string | null;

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
