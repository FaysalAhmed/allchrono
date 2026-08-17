import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { DealersController } from './dealers.controller';
import { DealersService } from './dealers.service';

@Module({
  imports: [PrismaModule, IdentityModule],
  controllers: [DealersController],
  providers: [DealersService],
})
export class DealersModule {}
