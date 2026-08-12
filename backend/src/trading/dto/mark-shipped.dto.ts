import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class MarkShippedDto {
  @ApiProperty({ example: '1Z999AA10123456784' })
  @IsString()
  @IsNotEmpty()
  trackingNumber: string;
}
