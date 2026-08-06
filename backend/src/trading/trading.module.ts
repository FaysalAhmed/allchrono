import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { TradingController } from './trading.controller';
import { TradingService } from './trading.service';
import { TradeProjectionService } from './trade-projection.service';
import { EscrowIdempotencyService } from './escrow-idempotency.service';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [PrismaModule, IdentityModule],
  controllers: [TradingController],
  providers: [
    TradingService,
    TradeProjectionService,
    EscrowIdempotencyService,
    RolesGuard,
  ],
  exports: [TradingService],
})
export class TradingModule {}
