import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from './types/auth-user';

export const TRADE_INCLUDE = {
  watch: {
    select: {
      id: true,
      referenceNumber: true,
      brand: true,
      model: true,
      serialNumber: true,
      condition: true,
      photos: true,
    },
  },
  seller: { select: { id: true, firstName: true, lastName: true } },
  buyer: { select: { id: true, firstName: true, lastName: true } },
  authReport: {
    select: { verdict: true, notes: true, createdAt: true },
  },
} as const;

export type TradeWithRelations = Prisma.TradeGetPayload<{
  include: typeof TRADE_INCLUDE;
}>;

export type TradeView = ReturnType<TradeProjectionService['formatTrade']>;

@Injectable()
export class TradeProjectionService {
  formatTrade(trade: TradeWithRelations, caller?: AuthenticatedUser) {
    const callerId = caller ? this.userId(caller) : undefined;

    const base = {
      id: trade.id,
      state: trade.state,
      watch: trade.watch,
      seller: trade.seller,
      buyer: trade.buyer,
      grossPrice: Number(trade.grossPrice),
      trackingNumber: trade.trackingNumber,
      disputeReason: trade.disputeReason,
      shippedAt: trade.shippedAt,
      deliveredAt: trade.deliveredAt,
      releasedAt: trade.releasedAt,
      createdAt: trade.createdAt,
      updatedAt: trade.updatedAt,
      authReport: trade.authReport,
    };

    if (callerId && callerId === trade.sellerId) {
      return {
        ...base,
        projection: 'SELLER',
        commission: Number(trade.commission),
        netPayout: Number(trade.netPayout),
        shipmentSlaDeadline: trade.shipmentSlaDeadline,
      };
    }

    if (callerId && callerId === trade.buyerId) {
      return {
        ...base,
        projection: 'BUYER',
        buyerFundedAmount:
          trade.buyerFundedAmount != null
            ? Number(trade.buyerFundedAmount)
            : null,
        disputeDeadline: trade.disputeDeadline,
      };
    }

    return base;
  }

  private userId(user: AuthenticatedUser): string | undefined {
    return user?.sub ?? user?.id;
  }
}
