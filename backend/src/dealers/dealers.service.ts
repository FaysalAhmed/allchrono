import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ListDealersQueryDto } from './dto/list-dealers-query.dto';

@Injectable()
export class DealersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListDealersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;

    const where: Record<string, unknown> = {
      roles: { contains: 'SELLER' },
    };

    if (query.location) {
      where.location = { contains: query.location, mode: 'insensitive' };
    }

    if (query.kycStatus) {
      where.kycStatus = query.kycStatus;
    }

    const [dealers, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          location: true,
          bio: true,
          kycStatus: true,
          createdAt: true,
          _count: { select: { watches: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      data: dealers.map((d) => ({
        id: d.id,
        firstName: d.firstName,
        lastName: d.lastName,
        location: d.location,
        bio: d.bio,
        kycStatus: d.kycStatus,
        createdAt: d.createdAt,
        watchCount: d._count.watches,
      })),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  async findById(id: string) {
    const dealer = await this.prisma.user.findUnique({
      where: { id },
      include: {
        watches: {
          include: {
            passport: true,
            seller: { select: { id: true, firstName: true, lastName: true } },
            trades: { select: { id: true, state: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        sellerTrades: {
          select: { id: true, state: true, shippedAt: true, shipmentSlaDeadline: true },
        },
      },
    });

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    const totalTrades = dealer.sellerTrades.length;
    const shippedTrades = dealer.sellerTrades.filter(
      (t) => t.shippedAt !== null,
    ).length;
    const slaCompliant = dealer.sellerTrades.filter(
      (t) =>
        t.shippedAt !== null &&
        t.shipmentSlaDeadline !== null &&
        t.shippedAt <= t.shipmentSlaDeadline,
    ).length;

    const { sellerTrades: _, ...dealerData } = dealer;

    return {
      id: dealerData.id,
      firstName: dealerData.firstName,
      lastName: dealerData.lastName,
      location: dealerData.location,
      bio: dealerData.bio,
      kycStatus: dealerData.kycStatus,
      createdAt: dealerData.createdAt,
      watchCount: dealerData.watches.length,
      watches: dealerData.watches.map((w) => {
        const hasActiveTrade = w.trades.some(
          (t) =>
            !['RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY',
             'AUTH_FAILED', 'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT'].includes(t.state),
        );
        const isSold = w.trades.some((t) => t.state === 'RELEASED');

        let status: string;
        let available: boolean;
        if (hasActiveTrade) {
          status = 'IN_TRADE';
          available = false;
        } else if (isSold) {
          status = 'SOLD';
          available = false;
        } else {
          status = 'AVAILABLE';
          available = true;
        }

        return {
          id: w.id,
          slug: `${w.brand}-${w.model}-${w.referenceNumber}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''),
          referenceNumber: w.referenceNumber,
          brand: w.brand,
          model: w.model,
          askingPrice: Number(w.askingPrice),
          condition: w.condition,
          photos: w.photos,
          serialNumber: w.serialNumber,
          createdAt: w.createdAt,
          updatedAt: w.updatedAt,
          seller: w.seller,
          passport: w.passport
            ? { id: w.passport.id, serialNumber: w.passport.serialNumber }
            : null,
          status,
          available,
        };
      }),
      stats: {
        totalTrades,
        shippedTrades,
        slaComplianceRate:
          shippedTrades > 0
            ? Math.round((slaCompliant / shippedTrades) * 100)
            : null,
      },
    };
  }
}
