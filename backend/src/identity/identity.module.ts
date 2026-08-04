import { Module } from '@nestjs/common';
import { RolesGuard } from './guards/roles.guard';

@Module({
  controllers: [],
  providers: [RolesGuard],
  exports: [RolesGuard],
})
export class IdentityModule {}
