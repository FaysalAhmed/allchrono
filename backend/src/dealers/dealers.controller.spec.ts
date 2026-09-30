import { Test } from '@nestjs/testing';
import { DealersController } from './dealers.controller';
import { DealersService } from './dealers.service';
import { ListDealersQueryDto } from './dto/list-dealers-query.dto';

describe('DealersController', () => {
  let controller: DealersController;
  const service = {
    list: jest.fn(),
    findById: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [DealersController],
      providers: [{ provide: DealersService, useValue: service }],
    }).compile();

    controller = moduleRef.get(DealersController);
  });

  it('delegates listing to the service', async () => {
    const query = { page: 1, limit: 12 } as ListDealersQueryDto;
    service.list.mockResolvedValue({ data: [], meta: {} });

    await controller.list(query);

    expect(service.list).toHaveBeenCalledWith(query);
  });

  it('delegates detail lookup to the service', async () => {
    service.findById.mockResolvedValue({ id: 'dealer-1' });

    await controller.findById('dealer-1');

    expect(service.findById).toHaveBeenCalledWith('dealer-1');
  });
});
