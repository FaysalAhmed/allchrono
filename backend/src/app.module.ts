import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { TradingModule } from './trading/trading.module';
import { WatchesModule } from './watches/watches.module';
import { PassportModule } from './passport/passport.module';
import { AuthenticationModule } from './authentication/authentication.module';
import { EscrowModule } from './escrow/escrow.module';
import { IdentityModule } from './identity/identity.module';
import { ObservabilityModule } from './observability/observability.module';
import { JwtAuthGuard } from './identity/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ObservabilityModule,
    PrismaModule,
    TradingModule,
    WatchesModule,
    PassportModule,
    AuthenticationModule,
    EscrowModule,
    IdentityModule,
  ],
  providers: [{ provide: APP_GUARD, useExisting: JwtAuthGuard }],
})
export class AppModule {}
