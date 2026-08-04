import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
} from 'class-validator';

export class CreateWatchDto {
  @IsString()
  @IsNotEmpty()
  referenceNumber: string;

  @IsString()
  @IsNotEmpty()
  brand: string;

  @IsString()
  @IsNotEmpty()
  model: string;

  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  askingPrice: number;

  @IsString()
  @IsNotEmpty()
  condition: string;

  @IsArray()
  @IsString({ each: true })
  photos: string[];

  @IsString()
  @IsNotEmpty()
  serialNumber: string;
}
