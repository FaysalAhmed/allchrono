import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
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
}
