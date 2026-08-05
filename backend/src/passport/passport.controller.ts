import { Controller, Get, Param } from '@nestjs/common';
import { PassportService } from './passport.service';
import { Public } from '../identity/decorators/public.decorator';

@Controller('passport')
export class PassportController {
  constructor(private readonly passportService: PassportService) {}

  @Public()
  @Get('by-serial/:serial')
  async getBySerial(@Param('serial') serial: string) {
    return this.passportService.getBySerial(serial);
  }
}
