import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import { AuthVerdict } from '../enums/auth-verdict.enum';

export class RecordVerdictDto {
  @IsEnum(AuthVerdict)
  verdict: AuthVerdict;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoHashes?: string[];
}
