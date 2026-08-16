import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWatchDto {
  @ApiProperty({ example: '126610LN' })
  @IsString()
  @IsNotEmpty()
  referenceNumber: string;

  @ApiProperty({ example: 'Rolex' })
  @IsString()
  @IsNotEmpty()
  brand: string;

  @ApiProperty({ example: 'Submariner Date' })
  @IsString()
  @IsNotEmpty()
  model: string;

  @ApiProperty({
    example: 14500,
    description: 'Asking price in USD (gross). Commission is 7%.',
  })
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  askingPrice: number;

  @ApiProperty({
    enum: ['NEW_UNWORN', 'MINT', 'EXCELLENT', 'GOOD', 'FAIR'],
  })
  @IsString()
  @IsNotEmpty()
  condition: string;

  @ApiProperty({ type: [String], description: 'Image URLs' })
  @IsArray()
  @IsString({ each: true })
  photos: string[];

  @ApiProperty({
    example: 'XS8A1223',
    description: 'Watch serial number. Must be unique across listings.',
  })
  @IsString()
  @IsNotEmpty()
  serialNumber: string;

  // Horological attributes (issue #65). All optional: a listing can be
  // created without a full spec sheet and enriched later.
  @ApiPropertyOptional({
    description: 'Year the watch was produced',
    example: 2020,
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1600)
  @Max(2100)
  yearOfProduction?: number;

  @ApiPropertyOptional({ example: 'Stainless steel' })
  @IsOptional()
  @IsString()
  caseMaterial?: string;

  @ApiPropertyOptional({ example: 'Stainless steel' })
  @IsOptional()
  @IsString()
  braceletMaterial?: string;

  @ApiPropertyOptional({ example: '41 mm' })
  @IsOptional()
  @IsString()
  caseDiameter?: string;

  @ApiPropertyOptional({
    description: 'Whether the watch ships with its original box and papers',
  })
  @Type(() => Boolean)
  @IsOptional()
  @IsBoolean()
  boxAndPapers?: boolean;

  @ApiPropertyOptional({ example: 'Automatic' })
  @IsOptional()
  @IsString()
  movement?: string;

  @ApiPropertyOptional({ example: '3235' })
  @IsOptional()
  @IsString()
  caliber?: string;

  @ApiPropertyOptional({ example: '70 hours' })
  @IsOptional()
  @IsString()
  powerReserve?: string;

  @ApiPropertyOptional({ example: 'Ceramic' })
  @IsOptional()
  @IsString()
  bezel?: string;

  @ApiPropertyOptional({ example: '300 m' })
  @IsOptional()
  @IsString()
  waterResistance?: string;

  @ApiPropertyOptional({ example: 'Black' })
  @IsOptional()
  @IsString()
  dialColor?: string;
}
