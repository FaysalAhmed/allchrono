import { Test } from '@nestjs/testing';
import { WatchesController } from './watches.controller';
import { WatchesService } from './watches.service';
import { CreateWatchDto } from './dto/create-watch.dto';
import { ListWatchesQueryDto } from './dto/list-watches-query.dto';
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../identity/types/auth-user';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard';
import { RolesGuard } from '../identity/guards/roles.guard';

describe('WatchesController', () => {
  let controller: WatchesController;
  const service = {
    create: jest.fn(),
    list: jest.fn(),
    findOne: jest.fn(),
    getBrands: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [WatchesController],
      providers: [{ provide: WatchesService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(WatchesController);
  });

  it('delegates watch creation to the service', async () => {
    const dto = { referenceNumber: 'REF-001' } as CreateWatchDto;
    const user = { sub: 'seller-1', roles: ['SELLER'] } as AuthenticatedUser;
    service.create.mockResolvedValue({ id: 'watch-1' });

    await controller.create(dto, { user } as AuthenticatedRequest);

    expect(service.create).toHaveBeenCalledWith(dto, user);
  });

  it('delegates listing to the service', async () => {
    const query = { page: 1, limit: 12 } as ListWatchesQueryDto;
    service.list.mockResolvedValue({ data: [], meta: {} });

    await controller.list(query);

    expect(service.list).toHaveBeenCalledWith(query);
  });

  it('delegates detail lookup to the service', async () => {
    service.findOne.mockResolvedValue({ id: 'watch-1' });

    await controller.findOne('watch-1');

    expect(service.findOne).toHaveBeenCalledWith('watch-1');
  });

  it('delegates distinct brand retrieval to the service', async () => {
    service.getBrands.mockResolvedValue(['Omega', 'Rolex']);

    const result = await controller.getBrands();

    expect(service.getBrands).toHaveBeenCalled();
    expect(result).toEqual(['Omega', 'Rolex']);
  });
});
