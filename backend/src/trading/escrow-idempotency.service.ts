import { createHash } from 'crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FundEscrowDto } from './dto/fund-escrow.dto';
import { TradeView } from './trade-projection.service';

@Injectable()
export class EscrowIdempotencyService {
  hashRequestBody(dto: FundEscrowDto): string {
    return createHash('sha256')
      .update(JSON.stringify(this.canonicalize(dto)))
      .digest('hex');
  }

  replayIdempotency(
    existing: Prisma.IdempotencyKeyGetPayload<{}>,
    tradeId: string,
    requestBodyHash: string,
  ): TradeView {
    if (existing.tradeId !== tradeId) {
      throw new ConflictException('Idempotency key is already in use');
    }
    if (existing.requestBodyHash !== requestBodyHash) {
      throw new ConflictException(
        'Idempotency key already used with a different request body',
      );
    }
    return existing.responseBody as unknown as TradeView;
  }

  isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as Prisma.PrismaClientKnownRequestError).code === 'P2002'
    );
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
}
