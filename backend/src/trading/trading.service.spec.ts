import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TradingService } from './trading.service';
import { TradeState } from './enums/trade-state.enum';
import { AuthVerdict } from './enums/auth-verdict.enum';
import { TradeApplicationService } from './trade-application.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OutboxService } from '../events/outbox.service';

describe('TradingService', () => {
  let service: TradingService;
  let prisma: {
    watch: { findUnique: jest.Mock };
    trade: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    authenticationReport: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let eventEmitter: EventEmitter2;

  const seller = { id: 'seller-1', firstName: 'Jane', lastName: 'Doe' };
  const buyer = { id: 'buyer-1', firstName: 'John', lastName: 'Smith' };
  const sellerUser = { sub: seller.id, roles: ['SELLER'] };
  const buyerUser = { sub: buyer.id, roles: ['BUYER'] };
  const adminUser = { sub: 'admin-1', roles: ['ADMIN'] };

  const makeTrade = (overrides: Record<string, unknown> = {}) => ({
    id: 'trade-1',
    state: TradeState.DRAFT,
    grossPrice: 10000,
    commission: 700,
    netPayout: 9300,
    buyerFundedAmount: null,
    trackingNumber: null,
    disputeReason: null,
    shipmentSlaDeadline: null,
    disputeDeadline: null,
    shippedAt: null,
    deliveredAt: null,
    releasedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    watchId: 'watch-1',
    sellerId: seller.id,
    buyerId: buyer.id,
    watch: {
      id: 'watch-1',
      referenceNumber: 'REF-001',
      brand: 'Rolex',
      model: 'Submariner',
      serialNumber: 'SN-001',
      condition: 'EXCELLENT',
      photos: [],
    },
    seller,
    buyer,
    authReport: null,
    ...overrides,
  });

  beforeEach(async () => {
    prisma = {
      watch: { findUnique: jest.fn() },
      trade: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      authenticationReport: { create: jest.fn() },
      $transaction: jest.fn((fn) => fn(prisma)),
    };

    eventEmitter = {
      emit: jest.fn(),
      on: jest.fn(),
      once: jest.fn(),
    } as unknown as EventEmitter2;

    const moduleRef = await Test.createTestingModule({
      providers: [
        TradingService,
        TradeApplicationService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
        { provide: OutboxService, useValue: { createEvent: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(TradingService);
  });

  describe('create', () => {
    it('creates a DRAFT trade with a 7% commission', async () => {
      prisma.watch.findUnique.mockResolvedValue({
        id: 'watch-1',
        sellerId: seller.id,
        askingPrice: 10000,
        trades: [],
      });
      prisma.trade.create.mockResolvedValue(makeTrade());

      const result = await service.create({ watchId: 'watch-1' }, buyerUser);

      expect(prisma.trade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            watchId: 'watch-1',
            sellerId: seller.id,
            buyerId: buyer.id,
            state: TradeState.DRAFT,
            grossPrice: 10000,
            commission: 700,
            netPayout: 9300,
          }),
        }),
      );
      expect(result.state).toBe(TradeState.DRAFT);
    });

    it('rejects requests without a buyer identity', async () => {
      await expect(service.create({ watchId: 'watch-1' }, {})).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws 404 when the watch does not exist', async () => {
      prisma.watch.findUnique.mockResolvedValue(null);

      await expect(
        service.create({ watchId: 'missing' }, buyerUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects creating a trade when the watch has an active trade', async () => {
      prisma.watch.findUnique.mockResolvedValue({
        id: 'watch-1',
        sellerId: seller.id,
        askingPrice: 10000,
        trades: [{ state: TradeState.PENDING_AUTH }],
      });

      await expect(
        service.create({ watchId: 'watch-1' }, buyerUser),
      ).rejects.toThrow(ConflictException);
    });

    it('allows a new trade after the previous one is terminal', async () => {
      prisma.watch.findUnique.mockResolvedValue({
        id: 'watch-1',
        sellerId: seller.id,
        askingPrice: 10000,
        trades: [{ state: TradeState.RELEASED }],
      });
      prisma.trade.create.mockResolvedValue(makeTrade());

      const result = await service.create({ watchId: 'watch-1' }, buyerUser);

      expect(result.state).toBe(TradeState.DRAFT);
    });
  });

  describe('submitForAuth', () => {
    it('transitions DRAFT to PENDING_AUTH for the seller', async () => {
      prisma.trade.findUnique.mockResolvedValue(makeTrade());
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.PENDING_AUTH }),
      );

      const result = await service.submitForAuth('trade-1', sellerUser);

      expect(prisma.trade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ state: TradeState.PENDING_AUTH }),
        }),
      );
      expect(result.state).toBe(TradeState.PENDING_AUTH);
    });

    it('forbids the buyer from submitting for auth', async () => {
      prisma.trade.findUnique.mockResolvedValue(makeTrade());

      await expect(service.submitForAuth('trade-1', buyerUser)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('lets an admin submit for auth on behalf of the seller', async () => {
      prisma.trade.findUnique.mockResolvedValue(makeTrade());
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.PENDING_AUTH }),
      );

      const result = await service.submitForAuth('trade-1', adminUser);

      expect(result.state).toBe(TradeState.PENDING_AUTH);
    });

    it('rejects an invalid transition', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.ESCROW_FUNDED }),
      );

      await expect(
        service.submitForAuth('trade-1', sellerUser),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('recordAuthVerdict', () => {
    it('records PASS and transitions to AUTH_PASSED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.PENDING_AUTH }),
      );
      prisma.authenticationReport.create.mockResolvedValue({ id: 'report-1' });
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );

      const result = await service.recordAuthVerdict(
        'trade-1',
        { verdict: AuthVerdict.PASS, notes: 'genuine' },
        { sub: 'auth-1', roles: ['AUTHENTICATOR'] },
      );

      expect(prisma.authenticationReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tradeId: 'trade-1',
            verdict: AuthVerdict.PASS,
            notes: 'genuine',
          }),
        }),
      );
      expect(result.state).toBe(TradeState.AUTH_PASSED);
    });

    it('records FAIL and transitions to AUTH_FAILED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.PENDING_AUTH }),
      );
      prisma.authenticationReport.create.mockResolvedValue({ id: 'report-1' });
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_FAILED }),
      );

      const result = await service.recordAuthVerdict(
        'trade-1',
        { verdict: AuthVerdict.FAIL },
        { sub: 'auth-1', roles: ['AUTHENTICATOR'] },
      );

      expect(result.state).toBe(TradeState.AUTH_FAILED);
    });

    it('rejects a verdict when not in PENDING_AUTH', async () => {
      prisma.trade.findUnique.mockResolvedValue(makeTrade());

      await expect(
        service.recordAuthVerdict(
          'trade-1',
          { verdict: AuthVerdict.PASS },
          { sub: 'auth-1' },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('markShipped', () => {
    it('transitions ESCROW_FUNDED to SHIPPED with tracking number', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.ESCROW_FUNDED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.SHIPPED, trackingNumber: 'TRK-1' }),
      );

      const result = await service.markShipped(
        'trade-1',
        { trackingNumber: 'TRK-1' },
        sellerUser,
      );

      expect(prisma.trade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            state: TradeState.SHIPPED,
            trackingNumber: 'TRK-1',
            shippedAt: expect.any(Date),
          }),
        }),
      );
      expect(result.state).toBe(TradeState.SHIPPED);
    });
  });

  describe('markDelivered', () => {
    it('transitions SHIPPED to DELIVERED and opens the dispute window', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.SHIPPED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({
          state: TradeState.DELIVERED,
          disputeDeadline: new Date('2026-01-20T00:00:00Z'),
        }),
      );

      const result = await service.markDelivered('trade-1');

      expect(prisma.trade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            state: TradeState.DELIVERED,
            deliveredAt: expect.any(Date),
            disputeDeadline: expect.any(Date),
          }),
        }),
      );
      expect(result.state).toBe(TradeState.DELIVERED);
    });
  });

  describe('dispute', () => {
    it('transitions DELIVERED to DISPUTED with a reason', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DELIVERED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.DISPUTED, disputeReason: 'not genuine' }),
      );

      const result = await service.dispute(
        'trade-1',
        { reason: 'not genuine' },
        buyerUser,
      );

      expect(result.state).toBe(TradeState.DISPUTED);
      expect(result.disputeReason).toBe('not genuine');
    });

    it('lets an admin raise a dispute on behalf of the buyer', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DELIVERED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.DISPUTED, disputeReason: 'not genuine' }),
      );

      const result = await service.dispute(
        'trade-1',
        { reason: 'not genuine' },
        adminUser,
      );

      expect(result.state).toBe(TradeState.DISPUTED);
    });
  });

  describe('unhappy terminals', () => {
    it('cancels from DRAFT', async () => {
      prisma.trade.findUnique.mockResolvedValue(makeTrade());
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.CANCELLED }),
      );

      const result = await service.cancel('trade-1', sellerUser);

      expect(result.state).toBe(TradeState.CANCELLED);
    });

    it('expires from AUTH_PASSED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.EXPIRED }),
      );

      const result = await service.expire('trade-1');

      expect(result.state).toBe(TradeState.EXPIRED);
    });

    it('marks lost in transit from SHIPPED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.SHIPPED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.LOST_IN_TRANSIT }),
      );

      const result = await service.lostInTransit('trade-1');

      expect(result.state).toBe(TradeState.LOST_IN_TRANSIT);
    });
  });

  describe('role-based projections', () => {
    it('shows the seller net payout and commission, not the buyer funded amount', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.ESCROW_FUNDED,
          buyerFundedAmount: 10000,
        }),
      );

      const result = (await service.getById('trade-1', sellerUser)) as Record<
        string,
        unknown
      >;

      expect(result.projection).toBe('SELLER');
      expect(result.netPayout).toBe(9300);
      expect(result.commission).toBe(700);
      expect(result.shipmentSlaDeadline).toBeDefined();
      expect(result.buyerFundedAmount).toBeUndefined();
    });

    it('shows the buyer funded amount and dispute deadline, not the net payout', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.DELIVERED,
          buyerFundedAmount: 10000,
          disputeDeadline: new Date('2026-01-20T00:00:00Z'),
        }),
      );

      const result = (await service.getById('trade-1', buyerUser)) as Record<
        string,
        unknown
      >;

      expect(result.projection).toBe('BUYER');
      expect(result.buyerFundedAmount).toBe(10000);
      expect(result.disputeDeadline).toBeInstanceOf(Date);
      expect(result.netPayout).toBeUndefined();
      expect(result.commission).toBeUndefined();
    });

    it('forbids a non-participant from reading a trade', async () => {
      prisma.trade.findUnique.mockResolvedValue(makeTrade());

      await expect(
        service.getById('trade-1', { sub: 'outsider-1' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lists every trade for an admin', async () => {
      prisma.trade.findMany.mockResolvedValue([
        makeTrade(),
        makeTrade({ id: 'trade-2' }),
      ]);

      const result = await service.listForUser(adminUser);

      expect(prisma.trade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      );
      expect(result.data).toHaveLength(2);
      expect(
        (result.data[0] as Record<string, unknown>).projection,
      ).toBe('ADMIN');
    });

    it('lets an admin read any trade with the ADMIN projection', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.DELIVERED,
          buyerFundedAmount: 10000,
          disputeDeadline: new Date('2026-01-20T00:00:00Z'),
          shipmentSlaDeadline: new Date('2026-01-10T00:00:00Z'),
        }),
      );

      const result = (await service.getById(
        'trade-1',
        adminUser,
      )) as Record<string, unknown>;

      expect(result.projection).toBe('ADMIN');
      expect(result.netPayout).toBe(9300);
      expect(result.buyerFundedAmount).toBe(10000);
      expect(result.disputeDeadline).toBeInstanceOf(Date);
    });
  });
});
