import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { WatchesController } from './watches.controller';
import { WatchesService } from './watches.service';

@Module({
  imports: [PrismaModule, IdentityModule],
  controllers: [WatchesController],
  providers: [WatchesService],
})
export class WatchesModule {}
