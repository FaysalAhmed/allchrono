import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { TradingController } from './trading.controller';
import { TradingService } from './trading.service';
import { TradeApplicationService } from './trade-application.service';
import { TradeLoggingListener } from './events/listeners/trade-logging.listener';
import { TradeNotificationListener } from './events/listeners/trade-notification.listener';
import { TradeSearchIndexListener } from './events/listeners/trade-search-index.listener';

@Module({
  imports: [EventEmitterModule.forRoot(), PrismaModule, IdentityModule],
  controllers: [TradingController],
  providers: [
    TradingService,
    TradeApplicationService,
    TradeLoggingListener,
    TradeNotificationListener,
    TradeSearchIndexListener,
  ],
  exports: [TradingService, TradeApplicationService],
})
export class TradingModule {}
