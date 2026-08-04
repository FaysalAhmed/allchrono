import { Test } from '@nestjs/testing';
import { TradingController } from './trading.controller';
import { TradingService } from './trading.service';
import { CreateTradeDto } from './dto/create-trade.dto';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { MarkShippedDto } from './dto/mark-shipped.dto';
import { RecordVerdictDto } from './dto/record-verdict.dto';
import { DisputeDto } from './dto/dispute.dto';
import { AuthenticatedRequest, AuthenticatedUser } from './types/auth-user';

describe('TradingController', () => {
  let controller: TradingController;
  const service = {
    create: jest.fn(),
    listForUser: jest.fn(),
    getById: jest.fn(),
    submitForAuth: jest.fn(),
    recordAuthVerdict: jest.fn(),
    fundEscrow: jest.fn(),
    markShipped: jest.fn(),
    markDelivered: jest.fn(),
    release: jest.fn(),
    dispute: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [TradingController],
      providers: [{ provide: TradingService, useValue: service }],
    }).compile();

    controller = moduleRef.get(TradingController);
  });

  it('delegates trade creation to the service', async () => {
    const dto = { watchId: 'watch-1' } as CreateTradeDto;
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;
    service.create.mockResolvedValue({ id: 'trade-1' });

    await controller.create(dto, { user } as AuthenticatedRequest);

    expect(service.create).toHaveBeenCalledWith(dto, user);
  });

  it('delegates trade listing to the service', async () => {
    const user = { sub: 'buyer-1' } as AuthenticatedUser;
    service.listForUser.mockResolvedValue({ data: [] });

    await controller.list({ user } as AuthenticatedRequest);

    expect(service.listForUser).toHaveBeenCalledWith(user);
  });

  it('delegates detail lookup to the service', async () => {
    const user = { sub: 'buyer-1' } as AuthenticatedUser;
    service.getById.mockResolvedValue({ id: 'trade-1' });

    await controller.findOne('trade-1', { user } as AuthenticatedRequest);

    expect(service.getById).toHaveBeenCalledWith('trade-1', user);
  });

  it('delegates submit-for-auth to the service', async () => {
    const user = { sub: 'seller-1', roles: ['SELLER'] } as AuthenticatedUser;

    await controller.submitForAuth('trade-1', { user } as AuthenticatedRequest);

    expect(service.submitForAuth).toHaveBeenCalledWith('trade-1', user);
  });

  it('delegates the authentication verdict to the service', async () => {
    const dto = { verdict: 'PASS' } as RecordVerdictDto;
    const user = {
      sub: 'auth-1',
      roles: ['AUTHENTICATOR'],
    } as AuthenticatedUser;

    await controller.recordAuthVerdict('trade-1', dto, {
      user,
    } as AuthenticatedRequest);

    expect(service.recordAuthVerdict).toHaveBeenCalledWith(
      'trade-1',
      dto,
      user,
    );
  });

  it('delegates escrow funding with the idempotency key header', async () => {
    const dto = { amount: 10000 } as FundEscrowDto;
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;

    await controller.fundEscrow('trade-1', 'key-1', dto, {
      user,
    } as AuthenticatedRequest);

    expect(service.fundEscrow).toHaveBeenCalledWith(
      'trade-1',
      dto,
      'key-1',
      user,
    );
  });

  it('delegates mark-shipped to the service', async () => {
    const dto = { trackingNumber: 'TRK-1' } as MarkShippedDto;
    const user = { sub: 'seller-1', roles: ['SELLER'] } as AuthenticatedUser;

    await controller.markShipped('trade-1', dto, {
      user,
    } as AuthenticatedRequest);

    expect(service.markShipped).toHaveBeenCalledWith('trade-1', dto, user);
  });

  it('delegates mark-delivered to the service', async () => {
    await controller.markDelivered('trade-1');

    expect(service.markDelivered).toHaveBeenCalledWith('trade-1');
  });

  it('delegates release to the service', async () => {
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;

    await controller.release('trade-1', { user } as AuthenticatedRequest);

    expect(service.release).toHaveBeenCalledWith('trade-1', user);
  });

  it('delegates dispute to the service', async () => {
    const dto = { reason: 'not genuine' } as DisputeDto;
    const user = { sub: 'buyer-1', roles: ['BUYER'] } as AuthenticatedUser;

    await controller.dispute('trade-1', dto, { user } as AuthenticatedRequest);

    expect(service.dispute).toHaveBeenCalledWith('trade-1', dto, user);
  });
});
