import {
  Body,
  Controller,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { TradingService } from '../trading/trading.service';
import { RecordVerdictDto } from '../trading/dto/record-verdict.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@Controller('trades')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuthenticationController {
  constructor(private readonly tradingService: TradingService) {}

  @Post(':id/authentication-verdict')
  @Roles('AUTHENTICATOR', 'ADMIN')
  async recordAuthVerdict(
    @Param('id') id: string,
    @Body() dto: RecordVerdictDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.tradingService.recordAuthVerdict(id, dto, req.user);
  }
}
