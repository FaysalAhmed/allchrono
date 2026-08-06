import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { WatchStatus } from '../enums/watch-status.enum';

export class ListWatchesQueryDto {
  @IsOptional()
  @IsEnum(WatchStatus)
  status?: WatchStatus;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page: number = 1;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 12;
}
