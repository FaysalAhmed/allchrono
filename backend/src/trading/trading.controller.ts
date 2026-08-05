import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { TradingService } from './trading.service';
import { CreateTradeDto } from './dto/create-trade.dto';
import { RecordVerdictDto } from './dto/record-verdict.dto';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { MarkShippedDto } from './dto/mark-shipped.dto';
import { DisputeDto } from './dto/dispute.dto';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { AuthenticatedRequest } from './types/auth-user';

@Controller('trades')
@UseGuards(RolesGuard)
export class TradingController {
  constructor(private readonly tradingService: TradingService) {}

  @Post()
  @Roles('BUYER', 'ADMIN')
  async create(
    @Body() dto: CreateTradeDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.create(dto, req.user);
  }

  @Get()
  async list(@Request() req: AuthenticatedRequest) {
    return this.tradingService.listForUser(req.user);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.tradingService.getById(id, req.user);
  }

  @Post(':id/submit-for-auth')
  @Roles('SELLER', 'ADMIN')
  async submitForAuth(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.submitForAuth(id, req.user);
  }

  @Post(':id/authentication-verdict')
  @Roles('AUTHENTICATOR', 'ADMIN')
  async recordAuthVerdict(
    @Param('id') id: string,
    @Body() dto: RecordVerdictDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.recordAuthVerdict(id, dto, req.user);
  }

  @Post(':id/fund-escrow')
  @Roles('BUYER', 'ADMIN')
  async fundEscrow(
    @Param('id') id: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: FundEscrowDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.fundEscrow(id, dto, idempotencyKey, req.user);
  }

  @Post(':id/mark-shipped')
  @Roles('SELLER', 'ADMIN')
  async markShipped(
    @Param('id') id: string,
    @Body() dto: MarkShippedDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.markShipped(id, dto, req.user);
  }

  @Post(':id/mark-delivered')
  @Roles('ADMIN')
  async markDelivered(@Param('id') id: string) {
    return this.tradingService.markDelivered(id);
  }

  @Post(':id/release')
  @Roles('BUYER', 'ADMIN')
  async release(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.tradingService.release(id, req.user);
  }

  @Post(':id/dispute')
  @Roles('BUYER', 'ADMIN')
  async dispute(
    @Param('id') id: string,
    @Body() dto: DisputeDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.dispute(id, dto, req.user);
  }
}
