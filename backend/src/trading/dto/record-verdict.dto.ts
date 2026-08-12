import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import { AuthVerdict } from '../enums/auth-verdict.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RecordVerdictDto {
  @ApiProperty({ enum: AuthVerdict })
  @IsEnum(AuthVerdict)
  verdict: AuthVerdict;

  @ApiPropertyOptional({ example: 'Case, dial and movement verified genuine' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'SHA-256 hashes of authentication photos',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoHashes?: string[];
}
