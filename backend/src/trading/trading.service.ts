import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTradeDto } from './dto/create-trade.dto';
import { MarkShippedDto } from './dto/mark-shipped.dto';
import { RecordVerdictDto } from './dto/record-verdict.dto';
import { DisputeDto } from './dto/dispute.dto';
import { TradeState } from './enums/trade-state.enum';
import { TERMINAL_TRADE_STATES } from './domain/trade-state-machine';
import { Money } from './domain/money';
import {
  formatTradeProjection,
  TRADE_INCLUDE,
  TradeWithRelations,
} from './domain/trade-projection';
import { Trade } from './domain/trade';
import { AuthenticatedUser } from '../identity/types/auth-user';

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

    const grossPrice = Money.of(Number(watch.askingPrice));
    const commission = grossPrice.times(0.07);
    const netPayout = grossPrice.minus(commission);

    const created = await this.prisma.trade.create({
      data: {
        watchId: dto.watchId,
        sellerId: watch.sellerId,
        buyerId,
        state: TradeState.DRAFT,
        grossPrice: grossPrice.getAmount(),
        commission: commission.getAmount(),
        netPayout: netPayout.getAmount(),
      },
      include: TRADE_INCLUDE,
    });

    return formatTradeProjection(created, this.userId(user));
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

    return {
      data: trades.map((trade) =>
        formatTradeProjection(trade, this.userId(user)),
      ),
    };
  }

  async getById(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertParticipant(trade, user);
    return formatTradeProjection(trade, this.userId(user));
  }

  async submitForAuth(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertSeller(trade, user);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.submitForAuth();

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated, this.userId(user));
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
    const aggregate = this.tradeFromRecord(trade);
    const to = aggregate.recordAuthVerdict(dto.verdict);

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

    return formatTradeProjection(updated, this.userId(user));
  }

  async markShipped(
    tradeId: string,
    dto: MarkShippedDto,
    user: AuthenticatedUser,
  ) {
    const trade = await this.getTrade(tradeId);
    this.assertSeller(trade, user);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.markShipped(dto.trackingNumber);

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: {
        state: aggregate.getState(),
        trackingNumber: aggregate.getTrackingNumber(),
        shippedAt: aggregate.getShippedAt(),
      },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated, this.userId(user));
  }

  async markDelivered(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.markDelivered();

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: {
        state: aggregate.getState(),
        deliveredAt: aggregate.getDeliveredAt(),
        disputeDeadline: aggregate.getDisputeDeadline(),
      },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated);
  }

  async dispute(tradeId: string, dto: DisputeDto, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertBuyer(trade, user);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.dispute(dto.reason);

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: {
        state: aggregate.getState(),
        disputeReason: aggregate.getDisputeReason(),
      },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated, this.userId(user));
  }

  async cancel(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.getTrade(tradeId);
    this.assertSeller(trade, user);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.cancel();

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated, this.userId(user));
  }

  async expire(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.expire();

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated);
  }

  async lostInTransit(tradeId: string) {
    const trade = await this.getTrade(tradeId);
    const aggregate = this.tradeFromRecord(trade);
    aggregate.lostInTransit();

    const updated = await this.prisma.trade.update({
      where: { id: trade.id },
      data: { state: aggregate.getState() },
      include: TRADE_INCLUDE,
    });
    return formatTradeProjection(updated);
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
}
