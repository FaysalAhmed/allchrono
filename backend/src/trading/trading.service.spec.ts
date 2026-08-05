import { createHash } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TradingService } from './trading.service';
import { TradeProjectionService } from './trade-projection.service';
import { EscrowIdempotencyService } from './escrow-idempotency.service';
import { TradeState } from './enums/trade-state.enum';
import { AuthVerdict } from './enums/auth-verdict.enum';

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
    idempotencyKey: { findUnique: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };

  const seller = { id: 'seller-1', firstName: 'Jane', lastName: 'Doe' };
  const buyer = { id: 'buyer-1', firstName: 'John', lastName: 'Smith' };
  const sellerUser = { sub: seller.id, roles: ['SELLER'] };
  const buyerUser = { sub: buyer.id, roles: ['BUYER'] };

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
      idempotencyKey: { findUnique: jest.fn(), create: jest.fn() },
      $transaction: jest.fn((fn) => fn(prisma)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        TradingService,
        { provide: PrismaService, useValue: prisma },
        TradeProjectionService,
        EscrowIdempotencyService,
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

  describe('fundEscrow', () => {
    const fundedTrade = () =>
      makeTrade({
        state: TradeState.ESCROW_FUNDED,
        buyerFundedAmount: 10000,
        shipmentSlaDeadline: new Date('2026-01-10T00:00:00Z'),
      });

    const hashRequestBody = (body: Record<string, number>) =>
      createHash('sha256').update(JSON.stringify(body)).digest('hex');

    const idempotencyRecord = (
      requestBodyHash: string,
      tradeId = 'trade-1',
      responseBody = { id: 'trade-1', state: TradeState.ESCROW_FUNDED },
    ) => ({
      id: 'idem-1',
      idempotencyKey: 'key-1',
      tradeId,
      requestBodyHash,
      responseBody,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });

    it('requires an Idempotency-Key', async () => {
      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, undefined, buyerUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('transitions AUTH_PASSED to ESCROW_FUNDED and stores the key', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.update.mockResolvedValue(fundedTrade());

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(prisma.trade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            state: TradeState.ESCROW_FUNDED,
            buyerFundedAmount: 10000,
            shipmentSlaDeadline: expect.any(Date),
          }),
        }),
      );
      expect(prisma.idempotencyKey.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            idempotencyKey: 'key-1',
            tradeId: 'trade-1',
            requestBodyHash: hashRequestBody({ amount: 10000 }),
            responseBody: expect.anything(),
          }),
        }),
      );
      expect(result.state).toBe(TradeState.ESCROW_FUNDED);
    });

    it('replays the same key idempotently without double-funding', async () => {
      prisma.trade.findUnique.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.findUnique.mockResolvedValue(
        idempotencyRecord(hashRequestBody({ amount: 10000 })),
      );

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(prisma.trade.update).not.toHaveBeenCalled();
      expect(prisma.idempotencyKey.create).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'trade-1', state: TradeState.ESCROW_FUNDED });
    });

    it('conflicts when the same key is sent with a different request body', async () => {
      prisma.trade.findUnique.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.findUnique.mockResolvedValue(
        idempotencyRecord(hashRequestBody({ amount: 10000 })),
      );

      await expect(
        service.fundEscrow('trade-1', { amount: 9999 }, 'key-1', buyerUser),
      ).rejects.toThrow(ConflictException);
    });

    it('conflicts when the key was already used for a different trade', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.idempotencyKey.findUnique.mockResolvedValue(
        idempotencyRecord(hashRequestBody({ amount: 10000 }), 'trade-other'),
      );

      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, 'key-1', buyerUser),
      ).rejects.toThrow(ConflictException);
    });

    it('conflicts when already funded with a different key', async () => {
      prisma.trade.findUnique.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);

      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, 'key-2', buyerUser),
      ).rejects.toThrow(ConflictException);
    });

    it('replays a concurrent winner when the key is created by a racing request', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.trade.update.mockResolvedValue(fundedTrade());
      const cached = { id: 'trade-1', state: TradeState.ESCROW_FUNDED };
      prisma.idempotencyKey.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(
          idempotencyRecord(hashRequestBody({ amount: 10000 }), 'trade-1', cached),
        );
      prisma.idempotencyKey.create.mockRejectedValue({ code: 'P2002' });

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(result).toEqual(cached);
    });

    it('forbids funding as the seller', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );

      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, 'key-1', sellerUser),
      ).rejects.toThrow(ForbiddenException);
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
  });

  describe('release', () => {
    it('transitions DELIVERED to RELEASED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DELIVERED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.RELEASED, releasedAt: new Date() }),
      );

      const result = await service.release('trade-1', buyerUser);

      expect(result.state).toBe(TradeState.RELEASED);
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

    it('refunds pre-ship from ESCROW_FUNDED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.ESCROW_FUNDED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.REFUNDED_PRE_SHIP }),
      );

      const result = await service.refundPreShip('trade-1');

      expect(result.state).toBe(TradeState.REFUNDED_PRE_SHIP);
    });

    it('refunds post-delivery from DISPUTED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DISPUTED }),
      );
      prisma.trade.update.mockResolvedValue(
        makeTrade({ state: TradeState.REFUNDED_POST_DELIVERY }),
      );

      const result = await service.refundPostDelivery('trade-1');

      expect(result.state).toBe(TradeState.REFUNDED_POST_DELIVERY);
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
  });
});
