import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTradeDto {
  @ApiProperty({
    description:
      'Watch id (UUID). The watch must be AVAILABLE — one non-terminal Trade per watch.',
  })
  @IsString()
  @IsNotEmpty()
  watchId: string;
}
