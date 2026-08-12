import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TradingService } from './trading.service';
import { CreateTradeDto } from './dto/create-trade.dto';
import { MarkShippedDto } from './dto/mark-shipped.dto';
import { DisputeDto } from './dto/dispute.dto';
import { TradeDto } from './dto/trade.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@ApiTags('trading')
@ApiBearerAuth()
@Controller('trades')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TradingController {
  constructor(private readonly tradingService: TradingService) {}

  @Post()
  @Roles('BUYER', 'ADMIN')
  @ApiOperation({
    summary: 'Create a trade (checkout)',
    description:
      'Buyer starts a Trade for an AVAILABLE watch. One non-terminal Trade per watch. Returns the BUYER projection.',
  })
  @ApiCreatedResponse({ type: TradeDto })
  @ApiResponse({
    status: 409,
    description: 'Watch is not available (already in a non-terminal Trade)',
  })
  @ApiResponse({ status: 404, description: 'Watch not found' })
  async create(
    @Body() dto: CreateTradeDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.create(dto, req.user);
  }

  @Get()
  @ApiOperation({
    summary: 'List my trades',
    description:
      "Returns the caller's trades, projected for their role (SELLER sees commission/net payout, BUYER sees funded amount/dispute deadline).",
  })
  @ApiOkResponse({ type: TradeDto, isArray: true })
  async list(@Request() req: AuthenticatedRequest) {
    return this.tradingService.listForUser(req.user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a trade',
    description:
      "Role-projected trade detail. Neither party sees the other's payment details.",
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({
    status: 404,
    description: 'Trade not found or not owned by caller',
  })
  async findOne(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.tradingService.getById(id, req.user);
  }

  @Post(':id/submit-for-auth')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({
    summary: 'Submit for authentication',
    description: 'Transitions DRAFT → PENDING_AUTH. Requires SELLER or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in DRAFT state' })
  async submitForAuth(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.submitForAuth(id, req.user);
  }

  @Post(':id/mark-shipped')
  @Roles('SELLER', 'ADMIN')
  @ApiOperation({
    summary: 'Mark shipped',
    description:
      'Transitions ESCROW_FUNDED → SHIPPED. Requires SELLER or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in ESCROW_FUNDED state' })
  async markShipped(
    @Param('id') id: string,
    @Body() dto: MarkShippedDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.markShipped(id, dto, req.user);
  }

  @Post(':id/mark-delivered')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Mark delivered',
    description: 'Transitions SHIPPED → DELIVERED. ADMIN only.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in SHIPPED state' })
  async markDelivered(@Param('id') id: string) {
    return this.tradingService.markDelivered(id);
  }

  @Post(':id/dispute')
  @Roles('BUYER', 'ADMIN')
  @ApiOperation({
    summary: 'Open a dispute',
    description: 'Transitions DELIVERED → DISPUTED. Requires BUYER or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({
    status: 400,
    description: 'Trade not in DELIVERED state or dispute window closed',
  })
  async dispute(
    @Param('id') id: string,
    @Body() dto: DisputeDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.dispute(id, dto, req.user);
  }
}
