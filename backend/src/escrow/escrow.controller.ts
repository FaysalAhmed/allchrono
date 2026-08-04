import {
  Body,
  Controller,
  Headers,
  Param,
  Post,
  Request,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { EscrowService } from './escrow.service';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@Controller('trades')
@UseGuards(RolesGuard)
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) {}

  @Post(':id/fund-escrow')
  @Roles('BUYER', 'ADMIN')
  async fundEscrow(
    @Param('id') id: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: FundEscrowDto,
    @Res({ passthrough: true }) res: Response,
    @Request() req: AuthenticatedRequest,
  ) {
    const { replayed, data } = await this.escrowService.fundEscrow(
      id,
      dto,
      idempotencyKey,
      req.user,
    );
    res.status(replayed ? 200 : 201);
    return data;
  }

  @Post(':id/release')
  @Roles('BUYER', 'ADMIN')
  async release(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.escrowService.release(id, req.user);
  }

  @Post(':id/refund-pre-ship')
  @Roles('BUYER', 'ADMIN')
  async refundPreShip(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.escrowService.refundPreShip(id, req.user);
  }

  @Post(':id/refund-post-delivery')
  @Roles('ADMIN')
  async refundPostDelivery(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.escrowService.refundPostDelivery(id, req.user);
  }
}
