import { ApiProperty } from '@nestjs/swagger';

export class UserProfileDto {
  @ApiProperty({ description: 'User id (UUID)' })
  id: string;

  @ApiProperty({ example: 'buyer@allchrono.dev' })
  email: string;

  @ApiProperty({ example: 'Buyer' })
  firstName: string;

  @ApiProperty({ example: 'One' })
  lastName: string;

  @ApiProperty({
    type: [String],
    description: 'Roles granted to the user',
    example: ['BUYER'],
  })
  roles: string[];

  @ApiProperty({
    enum: ['PENDING', 'VERIFIED', 'REJECTED'],
    description: 'KYC status (simulated)',
  })
  kycStatus: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}
