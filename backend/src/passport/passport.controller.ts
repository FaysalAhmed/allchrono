import { Controller, Get, Param, Query } from '@nestjs/common';
import { PassportService } from './passport.service';
import { GetPassportQueryDto } from './dto/get-passport-query.dto';
import { Public } from '../identity/decorators/public.decorator';

@Controller('passport')
export class PassportController {
  constructor(private readonly passportService: PassportService) {}

  @Public()
  @Get('by-serial/:serial')
  async getBySerial(
    @Param('serial') serial: string,
    @Query() query: GetPassportQueryDto,
  ) {
    return this.passportService.getBySerial(serial, query);
  }
}
