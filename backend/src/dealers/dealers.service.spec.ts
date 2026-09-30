import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DealersService } from './dealers.service';

describe('DealersService', () => {
  let service: DealersService;
  let prisma: {
    user: {
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
    };
  };

  const dealerRow = {
    id: 'dealer-1',
    firstName: 'Amara',
    lastName: 'Okafor',
    location: 'New York, NY',
    bio: 'Veteran watch dealer.',
    kycStatus: 'VERIFIED',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    _count: { watches: 3 },
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [DealersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(DealersService);
  });

  describe('list', () => {
    it('returns paginated dealer list with watch counts', async () => {
      prisma.user.findMany.mockResolvedValue([dealerRow]);
      prisma.user.count.mockResolvedValue(1);

      const result = await service.list({ page: 1, limit: 12 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe('dealer-1');
      expect(result.data[0].watchCount).toBe(3);
      expect(result.meta).toEqual(
        expect.objectContaining({ total: 1, totalPages: 1, hasNext: false, hasPrev: false }),
      );
    });

    it('applies location filter', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.list({ page: 1, limit: 12, location: 'New York' });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            location: { contains: 'New York', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('applies kycStatus filter', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.list({ page: 1, limit: 12, kycStatus: 'VERIFIED' });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ kycStatus: 'VERIFIED' }),
        }),
      );
    });

    it('paginates results correctly', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(25);

      const result = await service.list({ page: 2, limit: 12 });

      expect(result.meta).toEqual(
        expect.objectContaining({ total: 25, totalPages: 3, hasNext: true, hasPrev: true }),
      );
    });
  });

  describe('findById', () => {
    it('returns dealer profile with watches and stats', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...dealerRow,
        watches: [
          {
            id: 'w1',
            brand: 'Rolex',
            model: 'Submariner',
            referenceNumber: 'REF-001',
            askingPrice: 10000,
            condition: 'EXCELLENT',
            photos: [],
            serialNumber: 'SN-001',
            createdAt: new Date(),
            updatedAt: new Date(),
            passport: { id: 'p1', serialNumber: 'SN-001' },
            seller: { id: 'dealer-1', firstName: 'Amara', lastName: 'Okafor' },
            trades: [{ state: 'RELEASED' }],
          },
        ],
        sellerTrades: [
          { id: 't1', state: 'RELEASED', shippedAt: new Date('2026-01-10'), shipmentSlaDeadline: new Date('2026-01-12') },
          { id: 't2', state: 'SHIPPED', shippedAt: new Date('2026-08-01'), shipmentSlaDeadline: new Date('2026-08-03') },
        ],
      });

      const result = await service.findById('dealer-1');

      expect(result.id).toBe('dealer-1');
      expect(result.watches).toHaveLength(1);
      expect(result.stats.totalTrades).toBe(2);
      expect(result.stats.shippedTrades).toBe(2);
      expect(result.stats.slaComplianceRate).toBe(100);
    });

    it('throws NotFoundException for unknown dealer', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(NotFoundException);
    });

    it('returns null slaComplianceRate when no shipped trades', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...dealerRow,
        watches: [],
        sellerTrades: [],
      });

      const result = await service.findById('dealer-1');

      expect(result.stats.slaComplianceRate).toBeNull();
    });
  });
});
