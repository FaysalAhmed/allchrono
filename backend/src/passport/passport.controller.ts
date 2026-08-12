import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { PassportService } from './passport.service';
import { GetPassportQueryDto } from './dto/get-passport-query.dto';
import { PassportResponseDto } from './dto/passport-response.dto';
import { Public } from '../identity/decorators/public.decorator';

@ApiTags('passport')
@Controller('passport')
export class PassportController {
  constructor(private readonly passportService: PassportService) {}

  @Public()
  @Get('by-serial/:serial')
  @ApiOperation({
    summary: 'Get passport by serial (public)',
    description:
      'Public. Verifies the entire hash chain on read and returns `verified: boolean`. Tampered rows return `verified=false` without throwing.',
  })
  @ApiParam({
    name: 'serial',
    description:
      'Passport serial number, e.g. the watch serial (case-insensitive)',
    example: 'XS8A1223',
  })
  @ApiOkResponse({ type: PassportResponseDto })
  async getBySerial(
    @Param('serial') serial: string,
    @Query() query: GetPassportQueryDto,
  ) {
    return this.passportService.getBySerial(serial, query);
  }
}
