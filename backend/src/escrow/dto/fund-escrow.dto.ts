import { Type } from 'class-transformer';
import { IsNumber, IsPositive } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class FundEscrowDto {
  @ApiProperty({
    example: 14500,
    description:
      'Amount funded in USD. Must match the gross price. Same Idempotency-Key + different amount = 409.',
  })
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  amount: number;
}
