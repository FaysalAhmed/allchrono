import { ApiProperty } from '@nestjs/swagger';
import { UserProfileDto } from './user-profile.dto';

export class AuthLoginResponseDto {
  @ApiProperty({
    description: 'JWT access token. Send as `Authorization: Bearer <token>`.',
  })
  token: string;

  @ApiProperty({ type: UserProfileDto })
  user: UserProfileDto;
}
