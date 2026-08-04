import { Test } from '@nestjs/testing';
import { PassportController } from './passport.controller';
import { PassportService } from './passport.service';

describe('PassportController', () => {
  let controller: PassportController;
  const service = { getBySerial: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [PassportController],
      providers: [{ provide: PassportService, useValue: service }],
    }).compile();

    controller = moduleRef.get(PassportController);
  });

  it('delegates serial lookup to the service with default pagination', async () => {
    service.getBySerial.mockResolvedValue({ serial: 'SN-001', verified: true });

    const result = await controller.getBySerial('SN-001', {
      offset: 0,
      limit: 50,
    });

    expect(service.getBySerial).toHaveBeenCalledWith('SN-001', {
      offset: 0,
      limit: 50,
    });
    expect(result.verified).toBe(true);
  });
});
