import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TradeState } from '../trading/enums/trade-state.enum';
import { addDays, isUniqueViolation } from '../trading/domain/utils';
import {
  EscrowAmountMismatchException,
  InvalidTradeTransitionException,
  TradeNotFundedException,
} from '../trading/domain/trade-exceptions';
import {
  TradeApplicationService,
  TradeWithRelations,
} from '../trading/trade-application.service';
import { AuthenticatedUser } from '../identity/types/auth-user';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { canonicalHash, toJsonSafe } from './idempotency.util';
import { IDEMPOTENCY_KEY_TTL_DAYS } from './constants';

@Injectable()
export class EscrowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly tradeApp: TradeApplicationService,
  ) {}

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
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertBuyer(trade, user);
    this.tradeApp.setCachedTrade(trade);

    const callerId = this.userId(user)!;
    try {
      const result = await this.tradeApp.fundEscrow(
        tradeId,
        Number(dto.amount),
        callerId,
      );

      try {
        await this.prisma.idempotencyKey.create({
          data: {
            key: idempotencyKey,
            tradeId,
            requestBodyHash,
            responseBody: toJsonSafe(result.data) as Prisma.InputJsonValue,
          },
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

      return result;
    } catch (err) {
      throw this.translateDomainError(err);
    } finally {
      this.tradeApp.setCachedTrade(null);
    }
  }

  async release(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertBuyerOrAdmin(trade, user);

    if (trade.state === TradeState.RELEASED) {
      return this.tradeApp.formatTradeProjection(trade, this.userId(user));
    }

    this.tradeApp.setCachedTrade(trade);
    const callerId = this.userId(user)!;
    try {
      const updated = await this.tradeApp.release(tradeId, callerId);
      return this.tradeApp.formatTradeProjection(updated, callerId);
    } catch (err) {
      throw this.translateDomainError(err);
    } finally {
      this.tradeApp.setCachedTrade(null);
    }
  }

  async refundPreShip(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertBuyerOrAdmin(trade, user);

    if (trade.state === TradeState.REFUNDED_PRE_SHIP) {
      return this.tradeApp.formatTradeProjection(trade, this.userId(user));
    }

    this.tradeApp.setCachedTrade(trade);
    const callerId = this.userId(user)!;
    try {
      const updated = await this.tradeApp.refundPreShip(tradeId, callerId);
      return this.tradeApp.formatTradeProjection(updated, callerId);
    } catch (err) {
      throw this.translateDomainError(err);
    } finally {
      this.tradeApp.setCachedTrade(null);
    }
  }

  async refundPostDelivery(tradeId: string, user: AuthenticatedUser) {
    const trade = await this.tradeApp.getTrade(tradeId);
    this.assertAdmin(trade, user);

    if (trade.state === TradeState.REFUNDED_POST_DELIVERY) {
      return this.tradeApp.formatTradeProjection(trade, this.userId(user));
    }

    this.tradeApp.setCachedTrade(trade);
    const callerId = this.userId(user)!;
    try {
      const updated = await this.tradeApp.refundPostDelivery(tradeId, callerId);
      return this.tradeApp.formatTradeProjection(updated, callerId);
    } catch (err) {
      throw this.translateDomainError(err);
    } finally {
      this.tradeApp.setCachedTrade(null);
    }
  }

  private replayOrConflict(
    stored: { requestBodyHash: string; responseBody: Prisma.JsonValue },
    requestBodyHash: string,
  ): { replayed: boolean; data: unknown } {
    if (stored.requestBodyHash === requestBodyHash) {
      this.eventEmitter.emit('escrow.replayed', {});
      return { replayed: true, data: stored.responseBody };
    }
    this.eventEmitter.emit('escrow.conflict', {});
    throw new ConflictException(
      'Idempotency-Key was already used with a different request body',
    );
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
    throw err;
  }

  private userId(user: AuthenticatedUser): string | undefined {
    return user?.sub ?? user?.id;
  }
}
