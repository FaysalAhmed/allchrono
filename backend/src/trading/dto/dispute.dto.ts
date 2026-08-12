import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DisputeDto {
  @ApiProperty({ example: 'Watch arrives with a scratched crystal' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
