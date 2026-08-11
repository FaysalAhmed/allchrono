import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { TradingModule } from '../trading/trading.module';
import { EscrowController } from './escrow.controller';
import { EscrowService } from './escrow.service';

@Module({
  imports: [PrismaModule, IdentityModule, TradingModule],
  controllers: [EscrowController],
  providers: [EscrowService],
})
export class EscrowModule {}
