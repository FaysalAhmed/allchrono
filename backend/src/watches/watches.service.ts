import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWatchDto } from './dto/create-watch.dto';
import { ListWatchesQueryDto } from './dto/list-watches-query.dto';
import { WatchStatus } from './enums/watch-status.enum';
import { TradeState } from '../trading/enums/trade-state.enum';
import { TERMINAL_TRADE_STATES } from '../trading/domain/trade-state-machine';
import { AuthenticatedUser } from '../identity/types/auth-user';

export function generateWatchSlug(
  brand: string,
  model: string,
  referenceNumber: string,
): string {
  return `${brand}-${model}-${referenceNumber}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
const WATCH_DETAILS_INCLUDE = {
  passport: true,
  seller: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      location: true,
      kycStatus: true,
    },
  },
  trades: { select: { id: true, state: true } },
};

type WatchWithDetails = Prisma.WatchGetPayload<{
  include: typeof WATCH_DETAILS_INCLUDE;
}>;

@Injectable()
export class WatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateWatchDto, user?: AuthenticatedUser) {
    const sellerId = user?.sub ?? user?.id;
    if (!sellerId) {
      throw new UnauthorizedException('Authentication required');
    }

    await this.ensureUnique(dto.referenceNumber, dto.serialNumber);

    try {
      await this.prisma.$transaction(async (tx) => {
        const passport = await tx.passport.create({
          data: { serialNumber: dto.serialNumber },
        });

        return tx.watch.create({
          data: {
            referenceNumber: dto.referenceNumber,
            brand: dto.brand,
            model: dto.model,
            askingPrice: dto.askingPrice,
            condition: dto.condition,
            yearOfProduction: dto.yearOfProduction ?? null,
            caseMaterial: dto.caseMaterial ?? null,
            braceletMaterial: dto.braceletMaterial ?? null,
            caseDiameter: dto.caseDiameter ?? null,
            bezelMaterial: dto.bezelMaterial ?? null,
            waterResistance: dto.waterResistance ?? null,
            dialColor: dto.dialColor ?? null,
            movement: dto.movement ?? null,
            powerReserve: dto.powerReserve ?? null,
            caliber: dto.caliber ?? null,
            boxAndPapers: dto.boxAndPapers ?? false,
            photos: dto.photos,
            serialNumber: dto.serialNumber,
            sellerId,
            passportId: passport.id,
          },
        });
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'A watch with this reference number or serial number already exists',
        );
      }
      throw error;
    }

    return this.findOneByReference(dto.referenceNumber);
  }

  async list(query: ListWatchesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;

    const watches = await this.prisma.watch.findMany({
      orderBy: { createdAt: 'desc' },
      include: WATCH_DETAILS_INCLUDE,
    });

    let result = watches.map((watch) => this.formatWatch(watch));

    if (query.status) {
      result = result.filter((watch) => watch.status === query.status);
    }

    const total = result.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;

    return {
      data: result.slice(start, start + limit),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: start + limit < total,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(identifier: string) {
    const isUuid =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
        identifier,
      );

    let watch = await this.prisma.watch.findFirst({
      where: isUuid
        ? { id: identifier }
        : {
            OR: [
              { referenceNumber: { equals: identifier, mode: 'insensitive' } },
              { serialNumber: { equals: identifier, mode: 'insensitive' } },
            ],
          },
      include: WATCH_DETAILS_INCLUDE,
    });

    if (!watch && !isUuid) {
      const all = await this.prisma.watch.findMany({
        include: WATCH_DETAILS_INCLUDE,
      });
      watch =
        all.find(
          (w) =>
            generateWatchSlug(w.brand, w.model, w.referenceNumber) ===
            identifier.toLowerCase(),
        ) ?? null;
    }

    if (!watch) {
      throw new NotFoundException('Watch not found');
    }

    return this.formatWatch(watch);
  }

  async getAvailability(identifier: string) {
    const isUuid =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
        identifier,
      );

    const watch = await this.prisma.watch.findFirst({
      where: isUuid
        ? { id: identifier }
        : {
            OR: [
              { referenceNumber: { equals: identifier, mode: 'insensitive' } },
              { serialNumber: { equals: identifier, mode: 'insensitive' } },
            ],
          },
      include: { trades: { select: { state: true } } },
    });

    if (!watch) {
      throw new NotFoundException('Watch not found');
    }

    return this.computeStatus(watch.trades);
  }

  private async findOneByReference(referenceNumber: string) {
    const watch = await this.prisma.watch.findUnique({
      where: { referenceNumber },
      include: WATCH_DETAILS_INCLUDE,
    });

    if (!watch) {
      throw new NotFoundException('Watch not found');
    }

    return this.formatWatch(watch);
  }

  private async ensureUnique(referenceNumber: string, serialNumber: string) {
    const existing = await this.prisma.watch.findFirst({
      where: { OR: [{ referenceNumber }, { serialNumber }] },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'A watch with this reference number or serial number already exists',
      );
    }
  }

  private computeStatus(trades: { state: string }[]): {
    status: WatchStatus;
    available: boolean;
  } {
    if (
      trades.some(
        (trade) => !TERMINAL_TRADE_STATES.has(trade.state as TradeState),
      )
    ) {
      return { status: WatchStatus.IN_TRADE, available: false };
    }

    if (trades.some((trade) => trade.state === 'RELEASED')) {
      return { status: WatchStatus.SOLD, available: false };
    }

    return { status: WatchStatus.AVAILABLE, available: true };
  }

  private formatWatch(watch: WatchWithDetails) {
    const { status, available } = this.computeStatus(watch.trades ?? []);

    return {
      id: watch.id,
      slug: generateWatchSlug(watch.brand, watch.model, watch.referenceNumber),
      referenceNumber: watch.referenceNumber,
      brand: watch.brand,
      model: watch.model,
      askingPrice: Number(watch.askingPrice),
      condition: watch.condition,
      yearOfProduction: watch.yearOfProduction ?? null,
      caseMaterial: watch.caseMaterial ?? null,
      braceletMaterial: watch.braceletMaterial ?? null,
      caseDiameter: watch.caseDiameter ?? null,
      bezelMaterial: watch.bezelMaterial ?? null,
      waterResistance: watch.waterResistance ?? null,
      dialColor: watch.dialColor ?? null,
      movement: watch.movement ?? null,
      powerReserve: watch.powerReserve ?? null,
      caliber: watch.caliber ?? null,
      boxAndPapers: watch.boxAndPapers ?? false,
      photos: watch.photos,
      serialNumber: watch.serialNumber,
      createdAt: watch.createdAt,
      updatedAt: watch.updatedAt,
      seller: watch.seller,
      passport: watch.passport
        ? {
            id: watch.passport.id,
            serialNumber: watch.passport.serialNumber,
          }
        : null,
      status,
      available,
    };
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}
