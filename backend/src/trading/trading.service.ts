import { createHash } from 'crypto';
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
import { CreateTradeDto } from './dto/create-trade.dto';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { MarkShippedDto } from './dto/mark-shipped.dto';
import { RecordVerdictDto } from './dto/record-verdict.dto';
import { DisputeDto } from './dto/dispute.dto';
import { AuthVerdict } from './enums/auth-verdict.enum';
import { TradeState } from './enums/trade-state.enum';
import {
  TERMINAL_TRADE_STATES,
  TradeStateMachine,
} from './domain/trade-state-machine';
import { computeCommission, computeNetPayout } from './domain/commission';
import { AuthenticatedUser } from './types/auth-user';

const DISPUTE_WINDOW_DAYS = 14;
const SHIPMENT_SLA_DAYS = 3;

const TRADE_INCLUDE = {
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

type TradeWithRelations = Prisma.TradeGetPayload<{
  include: typeof TRADE_INCLUDE;
}>;

type TradeView = ReturnType<TradingService['formatTrade']>;

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

@Injectable()
export class TradingService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTradeDto, user: AuthenticatedUser) {
    const buyerId = this.userId(user);
    if (!buyerId) {
      throw new UnauthorizedException('Authentication required');
    }

    const watch = await this.prisma.watch.findUnique({
      where: { id: dto.watchId },
      select: {
        id: true,
        sellerId: true,
        askingPrice: true,
        trades: { select: { state: true } },
      },
    });

    if (!watch) {
      throw new NotFoundException('Watch not found');
    }

    const hasActiveTrade = watch.trades.some((trade) =>
      this.isNonTerminal(trade.state),
    );
    if (hasActiveTrade) {
      throw new ConflictException('Watch already has an active trade');
    }

    const grossPrice = Number(watch.askingPrice);

    const trade = await this.prisma.trade.create({
      data: {
        watchId: dto.watchId,
        sellerId: watch.sellerId,
        buyerId,
        state: TradeState.DRAFT,
        grossPrice,
        commission: computeCommission(grossPrice),
        netPayout: computeNetPayout(grossPrice),
      },
      include: TRADE_INCLUDE,
    });

    return this.formatTrade(trade, user);
  }

  async listForUser(user: AuthenticatedUser) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }

    const trades = await this.prisma.trade.findMany({
      where: { OR: [{ sellerId: id }, { buyerId: id }] },
      orderBy: { createdAt: 'desc' },
      include: TRADE_INCLUDE,
    });

    return { data: trades.map((trade) => this.formatTrade(trade, user)) };
  }

  async getById(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertParticipant(trade, user);
    return this.formatTrade(trade, user);
  }

  async submitForAuth(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertSeller(trade, user);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.PENDING_AUTH,
    );
    return this.transitionAndFormat(trade, TradeState.PENDING_AUTH);
  }

  async recordAuthVerdict(
    tradeId: string,
    dto: RecordVerdictDto,
    user: AuthenticatedUser,
  ) {
    const authenticatorId = this.userId(user);
    if (!authenticatorId) {
      throw new UnauthorizedException('Authentication required');
    }

    const trade = await this.getTrade(tradeId);
    const to = this.stateForVerdict(dto.verdict);
    TradeStateMachine.assertTransition(trade.state as TradeState, to);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.authenticationReport.create({
        data: {
          tradeId,
          authenticatorId,
          verdict: dto.verdict,
          notes: dto.notes ?? null,
          photoHashes: dto.photoHashes ?? [],
        },
      });

      return tx.trade.update({
        where: { id: tradeId },
        data: { state: to },
        include: TRADE_INCLUDE,
      });
    });

    return this.formatTrade(updated, user);
  }

  async fundEscrow(
    tradeId: string,
    dto: FundEscrowDto,
    idempotencyKey: string | undefined,
    user: AuthenticatedUser,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const trade = await this.getTrade(tradeId);
    this.assertBuyer(trade, user);

    const requestBodyHash = this.hashRequestBody(dto);
    const existing = await this.prisma.idempotencyKey.findUnique({
      where: { idempotencyKey },
    });

    if (existing) {
      return this.replayIdempotency(existing, trade, requestBodyHash);
    }

    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.ESCROW_FUNDED,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.trade.update({
          where: { id: trade.id },
          data: {
            state: TradeState.ESCROW_FUNDED,
            buyerFundedAmount: dto.amount,
            shipmentSlaDeadline: addDays(new Date(), SHIPMENT_SLA_DAYS),
          },
          include: TRADE_INCLUDE,
        });

        const response = this.formatTrade(updated, user);

        await tx.idempotencyKey.create({
          data: {
            idempotencyKey,
            tradeId: trade.id,
            requestBodyHash,
            responseBody: response as unknown as Prisma.InputJsonValue,
          },
        });

        return response;
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        const winner = await this.prisma.idempotencyKey.findUnique({
          where: { idempotencyKey },
        });
        if (winner) {
          return this.replayIdempotency(winner, trade, requestBodyHash);
        }
      }
      throw error;
    }
  }

  async markShipped(
    tradeId: string,
    dto: MarkShippedDto,
    user: AuthenticatedUser,
  ) {
    const trade = await this.getTrade(tradeId);
    this.assertSeller(trade, user);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.SHIPPED,
    );
    return this.transitionAndFormat(trade, TradeState.SHIPPED, {
      trackingNumber: dto.trackingNumber,
      shippedAt: new Date(),
    });
  }

  async markDelivered(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.DELIVERED,
    );
    return this.transitionAndFormat(trade, TradeState.DELIVERED, {
      deliveredAt: new Date(),
      disputeDeadline: addDays(new Date(), DISPUTE_WINDOW_DAYS),
    });
  }

  async release(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertBuyer(trade, user);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.RELEASED,
    );
    return this.transitionAndFormat(trade, TradeState.RELEASED, {
      releasedAt: new Date(),
    });
  }

  async dispute(tradeId: string, dto: DisputeDto, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertBuyer(trade, user);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.DISPUTED,
    );
    return this.transitionAndFormat(trade, TradeState.DISPUTED, {
      disputeReason: dto.reason,
    });
  }

  async cancel(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertSeller(trade, user);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.CANCELLED,
    );
    return this.transitionAndFormat(trade, TradeState.CANCELLED);
  }

  async expire(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.EXPIRED,
    );
    return this.transitionAndFormat(trade, TradeState.EXPIRED);
  }

  async refundPreShip(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.REFUNDED_PRE_SHIP,
    );
    return this.transitionAndFormat(trade, TradeState.REFUNDED_PRE_SHIP);
  }

  async refundPostDelivery(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.REFUNDED_POST_DELIVERY,
    );
    return this.transitionAndFormat(trade, TradeState.REFUNDED_POST_DELIVERY);
  }

  async lostInTransit(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    TradeStateMachine.assertTransition(
      trade.state as TradeState,
      TradeState.LOST_IN_TRANSIT,
    );
    return this.transitionAndFormat(trade, TradeState.LOST_IN_TRANSIT);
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

  private async transitionAndFormat(
    trade: TradeWithRelations,
    to: TradeState,
    data: Prisma.TradeUncheckedUpdateInput = {},
  ) {
    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: { ...data, state: to },
      include: TRADE_INCLUDE,
    });
    return this.formatTrade(updated);
  }

  private formatTrade(trade: TradeWithRelations, caller?: AuthenticatedUser) {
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

  private stateForVerdict(verdict: AuthVerdict): TradeState {
    return verdict === AuthVerdict.PASS
      ? TradeState.AUTH_PASSED
      : TradeState.AUTH_FAILED;
  }

  private isNonTerminal(state: string): boolean {
    return !TERMINAL_TRADE_STATES.has(state as TradeState);
  }

  private assertParticipant(
    trade: TradeWithRelations,
    user: AuthenticatedUser,
  ) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }
    if (id !== trade.sellerId && id !== trade.buyerId) {
      throw new ForbiddenException(
        'Access to this trade is restricted to the buyer and seller',
      );
    }
  }

  private assertSeller(trade: TradeWithRelations, user: AuthenticatedUser) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }
    if (id !== trade.sellerId) {
      throw new ForbiddenException('Only the seller can perform this action');
    }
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

  private userId(user: AuthenticatedUser): string | undefined {
    return user?.sub ?? user?.id;
  }

  private replayIdempotency(
    existing: Prisma.IdempotencyKeyGetPayload<{}>,
    trade: TradeWithRelations,
    requestBodyHash: string,
  ): TradeView {
    if (existing.tradeId !== trade.id) {
      throw new ConflictException('Idempotency key is already in use');
    }
    if (existing.requestBodyHash !== requestBodyHash) {
      throw new ConflictException(
        'Idempotency key already used with a different request body',
      );
    }
    return existing.responseBody as unknown as TradeView;
  }

  private hashRequestBody(dto: FundEscrowDto): string {
    return createHash('sha256')
      .update(JSON.stringify(this.canonicalize(dto)))
      .digest('hex');
  }

  private canonicalize(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map((item) => this.canonicalize(item));
    }
    if (value && typeof value === 'object') {
      return Object.keys(value as Record<string, unknown>)
        .sort()
        .reduce((acc: Record<string, unknown>, key: string) => {
          acc[key] = this.canonicalize((value as Record<string, unknown>)[key]);
          return acc;
        }, {});
    }
    return value;
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as Prisma.PrismaClientKnownRequestError).code === 'P2002'
    );
  }
}
