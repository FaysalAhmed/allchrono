import {
  Body,
  Controller,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TradingService } from '../trading/trading.service';
import { RecordVerdictDto } from '../trading/dto/record-verdict.dto';
import { TradeDto } from '../trading/dto/trade.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@ApiTags('authentication')
@ApiBearerAuth()
@Controller('trades')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuthenticationController {
  constructor(private readonly tradingService: TradingService) {}

  @Post(':id/authentication-verdict')
  @Roles('AUTHENTICATOR', 'ADMIN')
  @ApiOperation({
    summary: 'Record an authentication verdict',
    description:
      'Stub authenticator endpoint. PASS moves PENDING_AUTH → AUTH_PASSED; FAIL moves PENDING_AUTH → AUTH_FAILED (unhappy terminal). Requires AUTHENTICATOR or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'Trade id (UUID)' })
  @ApiOkResponse({ type: TradeDto })
  @ApiResponse({ status: 400, description: 'Trade not in PENDING_AUTH state' })
  async recordAuthVerdict(
    @Param('id') id: string,
    @Body() dto: RecordVerdictDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.recordAuthVerdict(id, dto, req.user);
  }
}
