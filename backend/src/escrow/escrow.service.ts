import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TradeState } from '../trading/enums/trade-state.enum';
import {
  formatTradeProjection,
  TRADE_INCLUDE,
  TradeWithRelations,
} from '../trading/domain/trade-projection';
import { addDays, isUniqueViolation } from '../trading/domain/utils';
import { Trade } from '../trading/domain/trade';
import { AuthenticatedUser } from '../identity/types/auth-user';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { canonicalHash, toJsonSafe } from './idempotency.util';
import { IDEMPOTENCY_KEY_TTL_DAYS } from './constants';

@Injectable()
export class EscrowService {
  constructor(private readonly prisma: PrismaService) {}

  async fundEscrow(
    tradeId: string,
    dto: FundEscrowDto,
    idempotencyKey: string | undefined,
    user: AuthenticatedUser,
  ): Promise<{ replayed: boolean; data: unknown }> {
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const cutoff = addDays(new Date(), -IDEMPOTENCY_KEY_TTL_DAYS);
    await this.prisma.idempotencyKey.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });

    const requestBodyHash = canonicalHash(dto);
    const existing = await this.prisma.idempotencyKey.findUnique({
      where: { key: idempotencyKey },
    });

    if (existing) {
      return this.replayOrConflict(existing, requestBodyHash);
    }

    const trade = await this.getTrade(tradeId);
    this.assertBuyer(trade, user);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.fundEscrow(Number(dto.amount));

    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await tx.trade.updateMany({
          where: { id: tradeId, state: TradeState.AUTH_PASSED },
          data: {
            state: aggregate.getState(),
            buyerFundedAmount:
              aggregate.getBuyerFundedAmount()?.getAmount() ?? null,
            shipmentSlaDeadline: aggregate.getShipmentSlaDeadline(),
          },
        });

        const updated = await tx.trade.findUniqueOrThrow({
          where: { id: tradeId },
          include: TRADE_INCLUDE,
        });

        if (result.count === 0 && updated.state !== TradeState.ESCROW_FUNDED) {
          throw new ConflictException(
            'Trade state changed while processing the funding',
          );
        }

        const response = formatTradeProjection(updated, this.userId(user));

        await tx.idempotencyKey.create({
          data: {
            key: idempotencyKey,
            tradeId,
            requestBodyHash,
            responseBody: toJsonSafe(response) as Prisma.InputJsonValue,
          },
        });

        return { replayed: result.count === 0, data: response };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const stored = await this.prisma.idempotencyKey.findUnique({
          where: { key: idempotencyKey },
        });
        if (stored) {
          return this.replayOrConflict(stored, requestBodyHash);
        }
      }
      throw error;
    }
  }

  async release(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertBuyerOrAdmin(trade, user);

    if (trade.state === TradeState.RELEASED) {
      return formatTradeProjection(trade, this.userId(user));
    }

    const aggregate = this.tradeFromRecord(trade);
    aggregate.release();

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.trade.updateMany({
        where: {
          id: tradeId,
          state: { in: [TradeState.DELIVERED, TradeState.DISPUTED] },
        },
        data: {
          state: aggregate.getState(),
          releasedAt: aggregate.getReleasedAt(),
        },
      });

      if (result.count === 0) {
        throw new ConflictException(
          'Trade state changed while processing the release',
        );
      }

      await tx.sellerPayout.create({
        data: {
          tradeId,
          sellerId: trade.sellerId,
          amount: trade.netPayout,
        },
      });

      return tx.trade.findUniqueOrThrow({
        where: { id: tradeId },
        include: TRADE_INCLUDE,
      });
    });

    return formatTradeProjection(updated, this.userId(user));
  }

  async refundPreShip(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertBuyerOrAdmin(trade, user);

    if (trade.state === TradeState.REFUNDED_PRE_SHIP) {
      return formatTradeProjection(trade, this.userId(user));
    }

    const aggregate = this.tradeFromRecord(trade);
    aggregate.refundPreShip();

    return this.transitionWithRefund(
      trade,
      TradeState.ESCROW_FUNDED,
      aggregate.getState(),
      user,
    );
  }

  async refundPostDelivery(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertAdmin(trade, user);

    if (trade.state === TradeState.REFUNDED_POST_DELIVERY) {
      return formatTradeProjection(trade, this.userId(user));
    }

    const aggregate = this.tradeFromRecord(trade);
    aggregate.refundPostDelivery();

    return this.transitionWithRefund(
      trade,
      TradeState.DISPUTED,
      aggregate.getState(),
      user,
    );
  }

  private replayOrConflict(
    stored: { requestBodyHash: string; responseBody: Prisma.JsonValue },
    requestBodyHash: string,
  ): { replayed: boolean; data: unknown } {
    if (stored.requestBodyHash === requestBodyHash) {
      return { replayed: true, data: stored.responseBody };
    }
    throw new ConflictException(
      'Idempotency-Key was already used with a different request body',
    );
  }

  private async getTrade(tradeId: string): Promise<TradeWithRelations> {
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: TRADE_INCLUDE,
    });

    if (!trade) {
      throw new NotFoundException('Trade not found');
    }

    return trade;
  }

  private tradeFromRecord(record: TradeWithRelations): Trade {
    return Trade.fromRecord({
      id: record.id,
      state: record.state as TradeState,
      sellerId: record.sellerId,
      buyerId: record.buyerId,
      watchId: record.watchId,
      grossPrice: Number(record.grossPrice),
      commission: Number(record.commission),
      netPayout: Number(record.netPayout),
      buyerFundedAmount: record.buyerFundedAmount
        ? Number(record.buyerFundedAmount)
        : null,
      trackingNumber: record.trackingNumber,
      disputeReason: record.disputeReason,
      shipmentSlaDeadline: record.shipmentSlaDeadline,
      disputeDeadline: record.disputeDeadline,
      shippedAt: record.shippedAt,
      deliveredAt: record.deliveredAt,
      releasedAt: record.releasedAt,
    });
  }

  private async transitionWithRefund(
    trade: TradeWithRelations,
    from: TradeState,
    newState: TradeState,
    user: AuthenticatedUser,
  ) {
    const refundAmount = trade.buyerFundedAmount;
    if (refundAmount == null) {
      throw new ConflictException(
        'Funds can only be refunded from an escrow-funded trade',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.trade.updateMany({
        where: { id: trade.id, state: from },
        data: { state: newState },
      });

      if (result.count === 0) {
        throw new ConflictException(
          'Trade state changed while processing the refund',
        );
      }

      await tx.buyerRefund.create({
        data: {
          tradeId: trade.id,
          buyerId: trade.buyerId,
          amount: refundAmount,
        },
      });

      return tx.trade.findUniqueOrThrow({
        where: { id: trade.id },
        include: TRADE_INCLUDE,
      });
    });

    return formatTradeProjection(updated, this.userId(user));
  }

  private assertBuyer(trade: TradeWithRelations, user: AuthenticatedUser) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }
    if (id !== trade.buyerId) {
      throw new ForbiddenException('Only the buyer can perform this action');
    }
  }

  private assertBuyerOrAdmin(
    trade: TradeWithRelations,
    user: AuthenticatedUser,
  ) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }
    if (id === trade.buyerId || this.isAdmin(user)) {
      return;
    }
    throw new ForbiddenException(
      'Only the buyer or an admin can perform this action',
    );
  }

  private assertAdmin(trade: TradeWithRelations, user: AuthenticatedUser) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }
    if (this.isAdmin(user)) {
      return;
    }
    throw new ForbiddenException('Only an admin can perform this action');
  }

  private isAdmin(user: AuthenticatedUser): boolean {
    return (user.roles ?? []).includes('ADMIN') || user.role === 'ADMIN';
  }

  private userId(user: AuthenticatedUser): string | undefined {
    return user?.sub ?? user?.id;
  }
}
