import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { TradingModule } from './trading/trading.module';
import { WatchesModule } from './watches/watches.module';
import { PassportModule } from './passport/passport.module';
import { AuthenticationModule } from './authentication/authentication.module';
import { EscrowModule } from './escrow/escrow.module';
import { IdentityModule } from './identity/identity.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    TradingModule,
    WatchesModule,
    PassportModule,
    AuthenticationModule,
    EscrowModule,
    IdentityModule,
  ],
})
export class AppModule {}
