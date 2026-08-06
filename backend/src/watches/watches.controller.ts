import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { WatchesService } from './watches.service';
import { CreateWatchDto } from './dto/create-watch.dto';
import { ListWatchesQueryDto } from './dto/list-watches-query.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@Controller('watches')
@UseGuards(RolesGuard)
export class WatchesController {
  constructor(private readonly watchesService: WatchesService) {}

  @Post()
  @Roles('SELLER', 'ADMIN')
  async create(
    @Body() dto: CreateWatchDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.watchesService.create(dto, req.user);
  }

  @Get()
  async list(@Query() query: ListWatchesQueryDto) {
    return this.watchesService.list(query);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.watchesService.findOne(id);
  }
}
