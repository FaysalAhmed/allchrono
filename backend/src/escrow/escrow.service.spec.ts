import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TradeState } from '../trading/enums/trade-state.enum';
import { TradeApplicationService } from '../trading/trade-application.service';
import { EscrowService } from './escrow.service';
import { canonicalHash } from './idempotency.util';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OutboxService } from '../events/outbox.service';

describe('EscrowService', () => {
  let service: EscrowService;
  let prisma: {
    trade: {
      findUnique: jest.Mock;
      updateMany: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    idempotencyKey: {
      findUnique: jest.Mock;
      create: jest.Mock;
      deleteMany: jest.Mock;
    };
    sellerPayout: { create: jest.Mock };
    buyerRefund: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let eventEmitter: EventEmitter2;

  const seller = { id: 'seller-1', firstName: 'Jane', lastName: 'Doe' };
  const buyer = { id: 'buyer-1', firstName: 'John', lastName: 'Smith' };
  const buyerUser = { sub: buyer.id, roles: ['BUYER'] };
  const sellerUser = { sub: seller.id, roles: ['SELLER'] };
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
      trade: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      idempotencyKey: {
        findUnique: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      sellerPayout: { create: jest.fn() },
      buyerRefund: { create: jest.fn() },
      $transaction: jest.fn((fn) => fn(prisma)),
    };

    eventEmitter = {
      emit: jest.fn(),
      on: jest.fn(),
      once: jest.fn(),
    } as unknown as EventEmitter2;

    const moduleRef = await Test.createTestingModule({
      providers: [
        EscrowService,
        TradeApplicationService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
        { provide: OutboxService, useValue: { createEvent: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(EscrowService);
  });

  describe('fundEscrow', () => {
    const fundedTrade = () =>
      makeTrade({
        state: TradeState.ESCROW_FUNDED,
        buyerFundedAmount: 10000,
        shipmentSlaDeadline: new Date('2026-01-10T00:00:00Z'),
      });

    it('requires an Idempotency-Key', async () => {
      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, undefined, buyerUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws 404 when the trade does not exist', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(null);

      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, 'key-1', buyerUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects funding an amount that does not match the gross price', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );

      await expect(
        service.fundEscrow('trade-1', { amount: 9000 }, 'key-1', buyerUser),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.trade.updateMany).not.toHaveBeenCalled();
      expect(prisma.idempotencyKey.create).not.toHaveBeenCalled();
    });

    it('prunes expired idempotency keys before looking up the key', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.create.mockResolvedValue({ id: 'record-1' });

      await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(prisma.idempotencyKey.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: { lt: expect.any(Date) },
          }),
        }),
      );
    });

    it('transitions AUTH_PASSED to ESCROW_FUNDED and records the key with the body hash', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.create.mockResolvedValue({ id: 'record-1' });

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(prisma.trade.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'trade-1',
            state: TradeState.AUTH_PASSED,
          }),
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
            key: 'key-1',
            tradeId: 'trade-1',
            requestBodyHash: canonicalHash({ amount: 10000 }),
            responseBody: expect.objectContaining({
              state: TradeState.ESCROW_FUNDED,
              projection: 'BUYER',
              buyerFundedAmount: 10000,
            }),
          }),
        }),
      );
      expect(result.replayed).toBe(false);
      expect((result.data as { state: string }).state).toBe(
        TradeState.ESCROW_FUNDED,
      );
    });

    it('replays the cached response for the same key and same body', async () => {
      const cached = { state: TradeState.ESCROW_FUNDED, projection: 'BUYER' };
      prisma.idempotencyKey.findUnique.mockResolvedValue({
        requestBodyHash: canonicalHash({ amount: 10000 }),
        responseBody: cached,
      });

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(result.replayed).toBe(true);
      expect(result.data).toEqual(cached);
      expect(prisma.trade.findUnique).not.toHaveBeenCalled();
      expect(prisma.trade.updateMany).not.toHaveBeenCalled();
      expect(prisma.idempotencyKey.create).not.toHaveBeenCalled();
    });

    it('conflicts when the same key is used with a different body', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue({
        requestBodyHash: canonicalHash({ amount: 10000 }),
        responseBody: {},
      });

      await expect(
        service.fundEscrow('trade-1', { amount: 5000 }, 'key-1', buyerUser),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects an invalid transition', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DRAFT }),
      );

      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, 'key-1', buyerUser),
      ).rejects.toThrow(ConflictException);
    });

    it('forbids funding as the seller', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );

      await expect(
        service.fundEscrow('trade-1', { amount: 10000 }, 'key-1', sellerUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('replays when a concurrent request funded the trade first', async () => {
      prisma.idempotencyKey.findUnique.mockResolvedValue(null);
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 0 });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.create.mockResolvedValue({ id: 'record-1' });

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(result.replayed).toBe(true);
      expect((result.data as { state: string }).state).toBe(
        TradeState.ESCROW_FUNDED,
      );
      expect(prisma.idempotencyKey.create).toHaveBeenCalled();
    });

    it('recovers a cached result when a concurrent request wins the key', async () => {
      prisma.idempotencyKey.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          requestBodyHash: canonicalHash({ amount: 10000 }),
          responseBody: { state: TradeState.ESCROW_FUNDED },
        });
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.AUTH_PASSED }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(fundedTrade());
      prisma.idempotencyKey.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      const result = await service.fundEscrow(
        'trade-1',
        { amount: 10000 },
        'key-1',
        buyerUser,
      );

      expect(result.replayed).toBe(true);
      expect(result.data).toEqual({ state: TradeState.ESCROW_FUNDED });
    });
  });

  describe('release', () => {
    it('transitions DELIVERED to RELEASED and credits the seller with a payout', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.DELIVERED,
          buyerFundedAmount: 10000,
        }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.sellerPayout.create.mockResolvedValue({ id: 'payout-1' });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(
        makeTrade({
          state: TradeState.RELEASED,
          buyerFundedAmount: 10000,
          releasedAt: new Date('2026-01-15T00:00:00Z'),
        }),
      );

      const result = (await service.release('trade-1', buyerUser)) as Record<
        string,
        unknown
      >;

      expect(prisma.trade.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'trade-1',
            state: { in: [TradeState.DELIVERED, TradeState.DISPUTED] },
          }),
          data: expect.objectContaining({
            state: TradeState.RELEASED,
            releasedAt: expect.any(Date),
          }),
        }),
      );
      expect(prisma.sellerPayout.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tradeId: 'trade-1',
            sellerId: 'seller-1',
            amount: 9300,
          }),
        }),
      );
      expect(result.state).toBe(TradeState.RELEASED);
      expect(result.projection).toBe('BUYER');
    });

    it('replays the projection when the trade is already released', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.RELEASED,
          buyerFundedAmount: 10000,
        }),
      );

      const result = (await service.release('trade-1', buyerUser)) as Record<
        string,
        unknown
      >;

      expect(result.state).toBe(TradeState.RELEASED);
      expect(prisma.trade.updateMany).not.toHaveBeenCalled();
      expect(prisma.sellerPayout.create).not.toHaveBeenCalled();
    });

    it('conflicts when the trade state changes concurrently and records no payout', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.DELIVERED,
          buyerFundedAmount: 10000,
        }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.release('trade-1', buyerUser)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.sellerPayout.create).not.toHaveBeenCalled();
    });

    it('refuses to release funds when escrow was never funded', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DELIVERED, buyerFundedAmount: null }),
      );

      await expect(service.release('trade-1', buyerUser)).rejects.toThrow(
        ConflictException,
      );
    });

    it('rejects releasing directly from ESCROW_FUNDED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.ESCROW_FUNDED,
          buyerFundedAmount: 10000,
        }),
      );

      await expect(service.release('trade-1', buyerUser)).rejects.toThrow(
        ConflictException,
      );
    });

    it('allows an admin to release', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.DISPUTED,
          buyerFundedAmount: 10000,
        }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.sellerPayout.create.mockResolvedValue({ id: 'payout-1' });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(
        makeTrade({ state: TradeState.RELEASED, buyerFundedAmount: 10000 }),
      );

      const result = (await service.release('trade-1', adminUser)) as Record<
        string,
        unknown
      >;

      expect(result.state).toBe(TradeState.RELEASED);
    });

    it('forbids the seller from releasing', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DELIVERED, buyerFundedAmount: 10000 }),
      );

      await expect(service.release('trade-1', sellerUser)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('refundPreShip', () => {
    it('transitions ESCROW_FUNDED to REFUNDED_PRE_SHIP and records a buyer refund', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.ESCROW_FUNDED,
          buyerFundedAmount: 10000,
        }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.buyerRefund.create.mockResolvedValue({ id: 'refund-1' });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(
        makeTrade({ state: TradeState.REFUNDED_PRE_SHIP }),
      );

      const result = (await service.refundPreShip(
        'trade-1',
        buyerUser,
      )) as Record<string, unknown>;

      expect(prisma.trade.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'trade-1',
            state: TradeState.ESCROW_FUNDED,
          }),
        }),
      );
      expect(prisma.buyerRefund.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tradeId: 'trade-1',
            buyerId: 'buyer-1',
            amount: 10000,
          }),
        }),
      );
      expect(result.state).toBe(TradeState.REFUNDED_PRE_SHIP);
      expect(result.projection).toBe('BUYER');
    });

    it('replays the projection when the trade is already refunded pre-ship', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.REFUNDED_PRE_SHIP }),
      );

      const result = (await service.refundPreShip(
        'trade-1',
        buyerUser,
      )) as Record<string, unknown>;

      expect(result.state).toBe(TradeState.REFUNDED_PRE_SHIP);
      expect(prisma.trade.updateMany).not.toHaveBeenCalled();
      expect(prisma.buyerRefund.create).not.toHaveBeenCalled();
    });

    it('conflicts when the trade is no longer in ESCROW_FUNDED', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.ESCROW_FUNDED,
          buyerFundedAmount: 10000,
        }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.refundPreShip('trade-1', buyerUser)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.buyerRefund.create).not.toHaveBeenCalled();
    });

    it('rejects a pre-ship refund once the trade has shipped', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.SHIPPED, buyerFundedAmount: 10000 }),
      );

      await expect(service.refundPreShip('trade-1', buyerUser)).rejects.toThrow(
        ConflictException,
      );
    });

    it('forbids the seller from refunding pre-ship', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({
          state: TradeState.ESCROW_FUNDED,
          buyerFundedAmount: 10000,
        }),
      );

      await expect(
        service.refundPreShip('trade-1', sellerUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('refundPostDelivery', () => {
    it('transitions DISPUTED to REFUNDED_POST_DELIVERY and records a buyer refund', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DISPUTED, buyerFundedAmount: 10000 }),
      );
      prisma.trade.updateMany.mockResolvedValue({ count: 1 });
      prisma.buyerRefund.create.mockResolvedValue({ id: 'refund-1' });
      prisma.trade.findUniqueOrThrow.mockResolvedValue(
        makeTrade({ state: TradeState.REFUNDED_POST_DELIVERY }),
      );

      const result = (await service.refundPostDelivery(
        'trade-1',
        adminUser,
      )) as Record<string, unknown>;

      expect(prisma.trade.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'trade-1',
            state: TradeState.DISPUTED,
          }),
        }),
      );
      expect(prisma.buyerRefund.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tradeId: 'trade-1',
            buyerId: 'buyer-1',
            amount: 10000,
          }),
        }),
      );
      expect(result.state).toBe(TradeState.REFUNDED_POST_DELIVERY);
    });

    it('replays the projection when the trade is already refunded post-delivery', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.REFUNDED_POST_DELIVERY }),
      );

      const result = (await service.refundPostDelivery(
        'trade-1',
        adminUser,
      )) as Record<string, unknown>;

      expect(result.state).toBe(TradeState.REFUNDED_POST_DELIVERY);
      expect(prisma.trade.updateMany).not.toHaveBeenCalled();
      expect(prisma.buyerRefund.create).not.toHaveBeenCalled();
    });

    it('forbids a non-admin from refunding post-delivery', async () => {
      prisma.trade.findUnique.mockResolvedValue(
        makeTrade({ state: TradeState.DISPUTED, buyerFundedAmount: 10000 }),
      );

      await expect(
        service.refundPostDelivery('trade-1', buyerUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
