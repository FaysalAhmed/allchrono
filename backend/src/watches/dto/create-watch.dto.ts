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
import { ApiProperty } from '@nestjs/swagger';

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

  @ApiProperty({
    example: 2021,
    required: false,
    description: 'Year of production.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(2100)
  yearOfProduction?: number;

  @ApiProperty({ example: 'Steel', required: false })
  @IsOptional()
  @IsString()
  caseMaterial?: string;

  @ApiProperty({ example: 'Steel', required: false })
  @IsOptional()
  @IsString()
  braceletMaterial?: string;

  @ApiProperty({ example: '41mm', required: false })
  @IsOptional()
  @IsString()
  caseDiameter?: string;

  @ApiProperty({ example: 'Black ceramic', required: false })
  @IsOptional()
  @IsString()
  bezelMaterial?: string;

  @ApiProperty({ example: '300m / 30atm', required: false })
  @IsOptional()
  @IsString()
  waterResistance?: string;

  @ApiProperty({ example: 'Black', required: false })
  @IsOptional()
  @IsString()
  dialColor?: string;

  @ApiProperty({ example: 'Automatic', required: false })
  @IsOptional()
  @IsString()
  movement?: string;

  @ApiProperty({ example: '70h', required: false })
  @IsOptional()
  @IsString()
  powerReserve?: string;

  @ApiProperty({ example: 'Cal. 3230', required: false })
  @IsOptional()
  @IsString()
  caliber?: string;

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  boxAndPapers?: boolean;
}
