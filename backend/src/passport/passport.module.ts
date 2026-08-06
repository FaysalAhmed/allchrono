import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { PassportController } from './passport.controller';
import {
  loadSignerIdFromPrivateKey,
  PassportSigner,
} from './passport-signer.service';
import { PassportService } from './passport.service';

@Module({
  imports: [PrismaModule],
  controllers: [PassportController],
  providers: [
    PassportService,
    {
      provide: PassportSigner,
      useFactory: (config: ConfigService) => {
        const privateKey = config.get<string>('PASSPORT_SIGNER_PRIVATE_KEY');
        if (!privateKey) {
          throw new Error(
            'PASSPORT_SIGNER_PRIVATE_KEY environment variable is required',
          );
        }
        return new PassportSigner(loadSignerIdFromPrivateKey(privateKey));
      },
      inject: [ConfigService],
    },
  ],
  exports: [PassportService, PassportSigner],
})
export class PassportModule {}
