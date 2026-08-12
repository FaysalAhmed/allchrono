import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTradeDto } from './dto/create-trade.dto';
import { MarkShippedDto } from './dto/mark-shipped.dto';
import { RecordVerdictDto } from './dto/record-verdict.dto';
import { DisputeDto } from './dto/dispute.dto';
import { TradeState } from './enums/trade-state.enum';
import {
  formatTradeProjection,
  TRADE_INCLUDE,
  TradeWithRelations,
} from './domain/trade-projection';
import {
  EscrowAmountMismatchException,
  InvalidTradeTransitionException,
  TradeNotFundedException,
  WatchAlreadyHasActiveTradeException,
} from './domain/trade-exceptions';
import { Watch } from './domain/watch';
import { TradeApplicationService } from './trade-application.service';
import { AuthenticatedUser } from '../identity/types/auth-user';

@Injectable()
export class TradingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly tradeApp: TradeApplicationService,
  ) {}

  async create(dto: CreateTradeDto, user: AuthenticatedUser) {
    const buyerId = this.userId(user);
    if (!buyerId) {
      throw new UnauthorizedException('Authentication required');
    }
    const watchRecord = await this.prisma.watch.findUnique({
      where: { id: dto.watchId },
      select: {
        id: true,
        sellerId: true,
        askingPrice: true,
        trades: { select: { state: true } },
      },
    });

    if (!watchRecord) {
      throw new NotFoundException('Watch not found');
    }

    try {
      const watch = Watch.fromRecord({
        id: watchRecord.id,
        sellerId: watchRecord.sellerId,
        trades: watchRecord.trades.map((t: { state: string }) => ({
          state: t.state as TradeState,
        })),
      });
      watch.assertNoActiveTrade();
    } catch (err) {
      throw this.translateDomainError(err);
    }

    const created = await this.tradeApp.createDraft({
      watchId: dto.watchId,
      sellerId: watchRecord.sellerId,
      buyerId,
      grossPrice: Number(watchRecord.askingPrice),
    });

    return formatTradeProjection(
      created,
      this.userId(user),
      this.isAdmin(user),
    );
  }

  async listForUser(user: AuthenticatedUser) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }

    const isAuthenticatorOrAdmin = user.roles?.some((role) =>
      ['AUTHENTICATOR', 'ADMIN'].includes(role),
    ) ?? false;
    const asAdmin = this.isAdmin(user);

    const trades = await this.prisma.trade.findMany({
      where: isAuthenticatorOrAdmin
        ? undefined
        : { OR: [{ sellerId: id }, { buyerId: id }] },
      orderBy: { createdAt: 'desc' },
      include: TRADE_INCLUDE,
    });

    return {
      data: trades.map((trade) =>
        formatTradeProjection(trade, this.userId(user), asAdmin),
      ),
    };
  }

  async getById(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertParticipant(trade, user);
    return formatTradeProjection(
      trade,
      this.userId(user),
      this.isAdmin(user),
    );
  }

  async submitForAuth(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertSeller(trade, user);
    this.tradeApp.setCachedTrade(trade);
    try {
      const updated = await this.tradeApp.submitForAuth(
        tradeId,
        this.userId(user)!,
      );
      return this.tradeApp.formatTradeProjection(updated, this.userId(user));
    } catch (err) {
      throw this.translateDomainError(err);
    } finally {
      this.tradeApp.setCachedTrade(null);
    }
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

    const trade = await this.tradeApp.getTrade(tradeId);

    if (
      trade.sellerId === authenticatorId ||
      trade.buyerId === authenticatorId
    ) {
      throw new ForbiddenException(
        'The seller or buyer cannot act as the authenticator',
      );
    }

    try {
      const updated = await this.tradeApp.recordAuthVerdict(
        tradeId,
        dto.verdict,
        authenticatorId,
        dto.notes,
      );
      return this.tradeApp.formatTradeProjection(updated, authenticatorId);
    } catch (err) {
      throw this.translateDomainError(err);
    }
  }

  async markShipped(
    tradeId: string,
    dto: MarkShippedDto,
    user: AuthenticatedUser,
  ) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertSeller(trade, user);
    this.tradeApp.setCachedTrade(trade);
    try {
      const updated = await this.tradeApp.markShipped(
        tradeId,
        dto.trackingNumber,
        this.userId(user)!,
      );
      return this.tradeApp.formatTradeProjection(updated, this.userId(user));
    } catch (err) {
      throw this.translateDomainError(err);
    } finally {
      this.tradeApp.setCachedTrade(null);
    }
  }

  async markDelivered(tradeId: string) {
    try {
      const updated = await this.tradeApp.markDelivered(tradeId);
      return this.tradeApp.formatTradeProjection(updated);
    } catch (err) {
      throw this.translateDomainError(err);
    }
  }

  async dispute(tradeId: string, dto: DisputeDto, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertBuyer(trade, user);
    try {
      const updated = await this.tradeApp.dispute(
        tradeId,
        dto.reason,
        this.userId(user)!,
      );
      return this.tradeApp.formatTradeProjection(updated, this.userId(user));
    } catch (err) {
      throw this.translateDomainError(err);
    }
  }

  async cancel(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertSeller(trade, user);
    try {
      const updated = await this.tradeApp.cancel(tradeId, this.userId(user)!);
      return this.tradeApp.formatTradeProjection(updated, this.userId(user));
    } catch (err) {
      throw this.translateDomainError(err);
    }
  }

  async expire(tradeId: string) {
    try {
      const updated = await this.tradeApp.expire(tradeId);
      return this.tradeApp.formatTradeProjection(updated);
    } catch (err) {
      throw this.translateDomainError(err);
    }
  }

  async lostInTransit(tradeId: string) {
    try {
      const updated = await this.tradeApp.lostInTransit(tradeId);
      return this.tradeApp.formatTradeProjection(updated);
    } catch (err) {
      throw this.translateDomainError(err);
    }
  }

  private assertParticipant(
    trade: TradeWithRelations,
    user: AuthenticatedUser,
  ) {
    const id = this.userId(user);
    if (!id) {
      throw new UnauthorizedException('Authentication required');
    }
    if (this.isAdmin(user)) {
      return;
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
    if (this.isAdmin(user)) {
      return;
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
    if (this.isAdmin(user)) {
      return;
    }
    if (id !== trade.buyerId) {
      throw new ForbiddenException('Only the buyer can perform this action');
    }
  }

  private translateDomainError(err: unknown): never {
    if (
      err instanceof InvalidTradeTransitionException ||
      err instanceof TradeNotFundedException
    ) {
      throw new ConflictException((err as Error).message);
    }
    if (err instanceof EscrowAmountMismatchException) {
      throw new BadRequestException((err as Error).message);
    }
    if (err instanceof WatchAlreadyHasActiveTradeException) {
      throw new ConflictException((err as Error).message);
    }
    throw err;
  }

  private userId(user: AuthenticatedUser): string | undefined {
    return user?.sub ?? user?.id;
  }

  private isAdmin(user: AuthenticatedUser): boolean {
    return (user.roles ?? []).includes('ADMIN') || user.role === 'ADMIN';
  }
}
