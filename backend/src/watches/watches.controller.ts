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
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { WatchesService } from './watches.service';
import { CreateWatchDto } from './dto/create-watch.dto';
import { ListWatchesQueryDto } from './dto/list-watches-query.dto';
import { WatchDto, WatchListResponseDto } from './dto/watch.dto';
import { Roles } from '../identity/decorators/roles.decorator';
import { RolesGuard } from '../identity/guards/roles.guard';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard';
import { Public } from '../identity/decorators/public.decorator';
import { AuthenticatedRequest } from '../identity/types/auth-user';

@ApiTags('watches')
@Controller('watches')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WatchesController {
  constructor(private readonly watchesService: WatchesService) {}

  @Post()
  @Roles('SELLER', 'ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create a listing',
    description:
      'Create a new watch listing with an optional Passport. Requires SELLER or ADMIN.',
  })
  @ApiCreatedResponse({ type: WatchDto, description: 'The created listing' })
  @ApiResponse({
    status: 409,
    description: 'A watch with this serialNumber already exists',
  })
  async create(
    @Body() dto: CreateWatchDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.watchesService.create(dto, req.user);
  }

  @Public()
  @Get()
  @ApiOperation({
    summary: 'List watches (public)',
    description:
      'Public, SEO-safe catalogue with search-param pagination. No auth required.',
  })
  @ApiOkResponse({ type: WatchListResponseDto })
  async list(@Query() query: ListWatchesQueryDto) {
    return this.watchesService.list(query);
  }

  @Public()
  @Get('brands')
  @ApiOperation({
    summary: 'Get distinct watch brands (public)',
    description:
      'Returns unique available watch brand names for filter pills.',
  })
  @ApiOkResponse({ type: [String] })
  async getBrands() {
    return this.watchesService.getBrands();
  }

  @Public()
  @Get(':id')
  @ApiOperation({
    summary: 'Get a watch (public)',
    description:
      'Public detail view including seller info, passport reference and availability.',
  })
  @ApiParam({ name: 'id', description: 'Watch id (UUID) or slug' })
  @ApiOkResponse({ type: WatchDto })
  @ApiResponse({ status: 404, description: 'Watch not found' })
  async findOne(@Param('id') id: string) {
    return this.watchesService.findOne(id);
  }
}
