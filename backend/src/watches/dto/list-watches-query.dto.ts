import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { WatchStatus } from '../enums/watch-status.enum';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ListWatchesQueryDto {
  @ApiPropertyOptional({ enum: WatchStatus })
  @IsOptional()
  @IsEnum(WatchStatus)
  status?: WatchStatus;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 12, minimum: 1, maximum: 50 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 12;
}
