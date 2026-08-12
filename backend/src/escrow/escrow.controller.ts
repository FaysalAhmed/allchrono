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
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EscrowService } from './escrow.service';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { TradeDto } from '../trading/dto/trade.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@ApiTags('escrow')
@ApiBearerAuth()
@Controller('trades')
@UseGuards(RolesGuard)
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) {}

  @Post(':id/fund-escrow')
  @Roles('BUYER', 'ADMIN')
  @ApiOperation({
    summary: 'Fund escrow (idempotent)',
    description:
      'Transitions AUTH_PASSED → ESCROW_FUNDED. Funds flow to the seller only via RELEASED from ESCROW_FUNDED. Sending the same `Idempotency-Key` replays the previous response (200); same key with a different body returns 409.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-generated key, unique per logical funding attempt',
    example: '8f14e45f-ceea-4d25-9a8c-1f7b0c9d2e3a',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({
    description: 'Replayed (200) or first-time (201) funding result',
    type: TradeDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Same Idempotency-Key sent with a different body',
  })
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
  @ApiOperation({
    summary: 'Release escrow to seller',
    description:
      'Transitions ESCROW_FUNDED (or DISPUTED) → RELEASED. The only path that moves funds to the seller. Requires BUYER or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in a releasable state' })
  async release(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.escrowService.release(id, req.user);
  }

  @Post(':id/refund-pre-ship')
  @Roles('BUYER', 'ADMIN')
  @ApiOperation({
    summary: 'Refund before shipping',
    description:
      'Transitions ESCROW_FUNDED → REFUNDED_PRE_SHIP. Funds return to the buyer. Requires BUYER or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in ESCROW_FUNDED state' })
  async refundPreShip(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.escrowService.refundPreShip(id, req.user);
  }

  @Post(':id/refund-post-delivery')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Refund after delivery (dispute resolution)',
    description:
      'Transitions DISPUTED → REFUNDED_POST_DELIVERY (resolved for buyer). ADMIN only.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in DISPUTED state' })
  async refundPostDelivery(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.escrowService.refundPostDelivery(id, req.user);
  }
}
