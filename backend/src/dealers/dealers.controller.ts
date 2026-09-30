import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DealersService } from './dealers.service';
import { ListDealersQueryDto } from './dto/list-dealers-query.dto';
import {
  DealerDetailDto,
  DealerListResponseDto,
} from './dto/dealer-response.dto';
import { Public } from '../identity/decorators/public.decorator';

@ApiTags('dealers')
@Controller('dealers')
@Public()
export class DealersController {
  constructor(private readonly dealersService: DealersService) {}

  @Get()
  @ApiOperation({
    summary: 'List verified dealers (public)',
    description:
      'Public, SEO-safe dealer directory. Returns sellers with watch count aggregations.',
  })
  @ApiOkResponse({ type: DealerListResponseDto })
  async list(@Query() query: ListDealersQueryDto) {
    return this.dealersService.list(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get dealer profile (public)',
    description:
      'Public dealer detail view with active listings, trade stats, and SLA compliance.',
  })
  @ApiParam({ name: 'id', description: 'Dealer user id (UUID)' })
  @ApiOkResponse({ type: DealerDetailDto })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async findById(@Param('id') id: string) {
    return this.dealersService.findById(id);
  }
}
