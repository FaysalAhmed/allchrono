import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RolesGuard } from '../trading/guards/roles.guard';
import { EscrowController } from './escrow.controller';
import { EscrowService } from './escrow.service';

@Module({
  imports: [PrismaModule],
  controllers: [EscrowController],
  providers: [EscrowService, RolesGuard],
})
export class EscrowModule {}
