import { IsNotEmpty, IsString } from 'class-validator';

export class MarkShippedDto {
  @IsString()
  @IsNotEmpty()
  trackingNumber: string;
}
