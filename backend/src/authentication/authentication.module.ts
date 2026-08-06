import { Module } from '@nestjs/common';
import { TradingModule } from '../trading/trading.module';
import { RolesGuard } from '../identity/guards/roles.guard';
import { AuthenticationController } from './authentication.controller';

@Module({
  imports: [TradingModule],
  controllers: [AuthenticationController],
  providers: [RolesGuard],
})
export class AuthenticationModule {}
