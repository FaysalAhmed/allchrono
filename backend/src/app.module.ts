import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { TradingModule } from './trading/trading.module';
import { WatchesModule } from './watches/watches.module';
import { PassportModule } from './passport/passport.module';
import { AuthenticationModule } from './authentication/authentication.module';
import { EscrowModule } from './escrow/escrow.module';
import { IdentityModule } from './identity/identity.module';
import { JwtAuthGuard } from './identity/guards/jwt-auth.guard';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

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
  providers: [
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule {}
