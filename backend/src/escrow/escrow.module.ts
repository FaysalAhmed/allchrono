import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { EscrowController } from './escrow.controller';
import { EscrowService } from './escrow.service';

@Module({
  imports: [PrismaModule, IdentityModule],
  controllers: [EscrowController],
  providers: [EscrowService],
})
export class EscrowModule {}
