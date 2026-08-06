import { Test } from '@nestjs/testing';
import { Response } from 'express';
import { EscrowController } from './escrow.controller';
import { EscrowService } from './escrow.service';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../identity/types/auth-user';

describe('EscrowController', () => {
  let controller: EscrowController;
  const service = {
    fundEscrow: jest.fn(),
    release: jest.fn(),
    refundPreShip: jest.fn(),
    refundPostDelivery: jest.fn(),
  };

  const res = { status: jest.fn().mockReturnThis() } as unknown as Response;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [EscrowController],
      providers: [{ provide: EscrowService, useValue: service }],
    }).compile();

    controller = moduleRef.get(EscrowController);
  });

  it('delegates escrow funding with the idempotency key header and returns 201 on first funding', async () => {
    const dto = { amount: 10000 } as FundEscrowDto;
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;
    service.fundEscrow.mockResolvedValue({
      replayed: false,
      data: { state: 'ESCROW_FUNDED' },
    });

    const result = await controller.fundEscrow('trade-1', 'key-1', dto, res, {
      user,
    } as AuthenticatedRequest);

    expect(service.fundEscrow).toHaveBeenCalledWith(
      'trade-1',
      dto,
      'key-1',
      user,
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(result).toEqual({ state: 'ESCROW_FUNDED' });
  });

  it('returns 200 with the cached response when the request is replayed', async () => {
    const dto = { amount: 10000 } as FundEscrowDto;
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;
    service.fundEscrow.mockResolvedValue({
      replayed: true,
      data: { state: 'ESCROW_FUNDED' },
    });

    const result = await controller.fundEscrow('trade-1', 'key-1', dto, res, {
      user,
    } as AuthenticatedRequest);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(result).toEqual({ state: 'ESCROW_FUNDED' });
  });

  it('delegates release to the service', async () => {
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;
    service.release.mockResolvedValue({ state: 'RELEASED' });

    await controller.release('trade-1', { user } as AuthenticatedRequest);

    expect(service.release).toHaveBeenCalledWith('trade-1', user);
  });

  it('delegates refund-pre-ship to the service', async () => {
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;

    await controller.refundPreShip('trade-1', { user } as AuthenticatedRequest);

    expect(service.refundPreShip).toHaveBeenCalledWith('trade-1', user);
  });

  it('delegates refund-post-delivery to the service', async () => {
    const user = { sub: 'admin-1', roles: ['ADMIN'] } as AuthenticatedUser;

    await controller.refundPostDelivery('trade-1', {
      user,
    } as AuthenticatedRequest);

    expect(service.refundPostDelivery).toHaveBeenCalledWith('trade-1', user);
  });
});
