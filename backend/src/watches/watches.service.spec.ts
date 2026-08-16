import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { WatchesService } from './watches.service';
import { WatchStatus } from './enums/watch-status.enum';

describe('WatchesService', () => {
  let service: WatchesService;
  let prisma: {
    watch: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
    };
    passport: { create: jest.Mock };
    $transaction: jest.Mock;
  };

  const seller = {
    id: 'seller-1',
    firstName: 'Jane',
    lastName: 'Doe',
    kycStatus: 'VERIFIED',
  };

  const watchRow = {
    id: 'watch-1',
    referenceNumber: 'REF-001',
    brand: 'Rolex',
    model: 'Submariner',
    askingPrice: 10000,
    condition: 'EXCELLENT',
    photos: ['https://example.com/1.jpg'],
    serialNumber: 'SN-001',
    yearOfProduction: 2021,
    caseMaterial: 'Oystersteel',
    braceletMaterial: 'Oystersteel',
    caseDiameter: '41 mm',
    boxAndPapers: true,
    movement: 'Automatic',
    caliber: '3235',
    powerReserve: '70 hours',
    bezel: 'Ceramic',
    waterResistance: '300 m',
    dialColor: 'Black',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    sellerId: seller.id,
    seller,
    passport: { id: 'passport-1', serialNumber: 'SN-001' },
    trades: [],
  };

  const createWatchDto = {
    referenceNumber: 'REF-001',
    brand: 'Rolex',
    model: 'Submariner',
    askingPrice: 10000,
    condition: 'EXCELLENT',
    photos: ['https://example.com/1.jpg'],
    serialNumber: 'SN-001',
    yearOfProduction: 2021,
    caseMaterial: 'Oystersteel',
    braceletMaterial: 'Oystersteel',
    caseDiameter: '41 mm',
    boxAndPapers: true,
    movement: 'Automatic',
    caliber: '3235',
    powerReserve: '70 hours',
    bezel: 'Ceramic',
    waterResistance: '300 m',
    dialColor: 'Black',
  };

  beforeEach(async () => {
    prisma = {
      watch: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
      },
      passport: { create: jest.fn() },
      $transaction: jest.fn((fn) => fn(prisma)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [WatchesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(WatchesService);
  });

  describe('create', () => {
    it('creates a passport and a watch in a transaction', async () => {
      prisma.watch.findFirst.mockResolvedValue(null);
      prisma.passport.create.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
      });
      prisma.watch.create.mockResolvedValue({
        id: 'watch-1',
        passportId: 'passport-1',
      });
      prisma.watch.findUnique.mockResolvedValue(watchRow);

      const result = await service.create(createWatchDto, {
        sub: seller.id,
        roles: ['SELLER'],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.passport.create).toHaveBeenCalledWith({
        data: { serialNumber: 'SN-001' },
      });
      expect(prisma.watch.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          referenceNumber: 'REF-001',
          sellerId: seller.id,
          passportId: 'passport-1',
          yearOfProduction: 2021,
          caseMaterial: 'Oystersteel',
          braceletMaterial: 'Oystersteel',
          caseDiameter: '41 mm',
          boxAndPapers: true,
          movement: 'Automatic',
          caliber: '3235',
          powerReserve: '70 hours',
          bezel: 'Ceramic',
          waterResistance: '300 m',
          dialColor: 'Black',
        }),
      });
      expect(result.id).toBe('watch-1');
      expect(result.available).toBe(true);
    });

    it('creates a watch without horological details (optional fields)', async () => {
      const minimalDto = {
        referenceNumber: 'REF-002',
        brand: 'Rolex',
        model: 'Daytona',
        askingPrice: 20000,
        condition: 'NEW_UNWORN',
        photos: [],
        serialNumber: 'SN-002',
      };
      prisma.watch.findFirst.mockResolvedValue(null);
      prisma.passport.create.mockResolvedValue({
        id: 'passport-2',
        serialNumber: 'SN-002',
      });
      prisma.watch.create.mockResolvedValue({
        id: 'watch-2',
        passportId: 'passport-2',
      });
      prisma.watch.findUnique.mockResolvedValue(watchRow);

      await service.create(minimalDto, { sub: seller.id });

      expect(prisma.watch.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          referenceNumber: 'REF-002',
          yearOfProduction: undefined,
          caseMaterial: undefined,
          movement: undefined,
          dialColor: undefined,
        }),
      });
    });

    it('rejects requests without a seller identity', async () => {
      await expect(service.create(createWatchDto, {})).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('returns 409 when the reference number is already in use', async () => {
      prisma.watch.findFirst.mockResolvedValue({ id: 'watch-other' });

      await expect(
        service.create(createWatchDto, { sub: seller.id }),
      ).rejects.toThrow(ConflictException);
    });

    it('maps a unique-constraint race to 409', async () => {
      prisma.watch.findFirst.mockResolvedValue(null);
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(
        service.create(createWatchDto, { sub: seller.id }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('list', () => {
    it('paginates and returns meta information', async () => {
      prisma.watch.findMany.mockResolvedValue([
        { ...watchRow, id: 'watch-1', referenceNumber: 'REF-001' },
        {
          ...watchRow,
          id: 'watch-2',
          referenceNumber: 'REF-002',
          trades: [{ state: 'DRAFT' }],
        },
        {
          ...watchRow,
          id: 'watch-3',
          referenceNumber: 'REF-003',
          trades: [{ state: 'RELEASED' }],
        },
      ]);

      const result = await service.list({ page: 1, limit: 2 });

      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 3,
          totalPages: 2,
          hasNext: true,
          hasPrev: false,
        }),
      );
      expect(result.data[0].status).toBe(WatchStatus.AVAILABLE);
      expect(result.data[1].status).toBe(WatchStatus.IN_TRADE);
    });

    it('filters by status before paginating', async () => {
      prisma.watch.findMany.mockResolvedValue([
        { ...watchRow, id: 'watch-1', trades: [] },
        { ...watchRow, id: 'watch-2', trades: [{ state: 'DRAFT' }] },
      ]);

      const result = await service.list({
        page: 1,
        limit: 10,
        status: WatchStatus.IN_TRADE,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe('watch-2');
      expect(result.meta.total).toBe(1);
    });

    it('marks a released trade as SOLD', async () => {
      prisma.watch.findMany.mockResolvedValue([
        { ...watchRow, id: 'watch-1', trades: [{ state: 'RELEASED' }] },
      ]);

      const result = await service.list({ page: 1, limit: 10 });

      expect(result.data[0].status).toBe(WatchStatus.SOLD);
      expect(result.data[0].available).toBe(false);
    });
  });

  describe('findOne', () => {
    it('returns a formatted watch with passport reference', async () => {
      prisma.watch.findFirst.mockResolvedValue(watchRow);

      const result = await service.findOne('watch-1');

      expect(result.id).toBe('watch-1');
      expect(result.passport).toEqual({
        id: 'passport-1',
        serialNumber: 'SN-001',
      });
      expect(result.askingPrice).toBe(10000);
      expect(result.yearOfProduction).toBe(2021);
      expect(result.caseMaterial).toBe('Oystersteel');
      expect(result.caseDiameter).toBe('41 mm');
      expect(result.boxAndPapers).toBe(true);
      expect(result.movement).toBe('Automatic');
      expect(result.waterResistance).toBe('300 m');
      expect(result.dialColor).toBe('Black');
      expect(result.seller.kycStatus).toBe('VERIFIED');
    });

    it('throws 404 when the watch does not exist', async () => {
      prisma.watch.findFirst.mockResolvedValue(null);
      prisma.watch.findMany.mockResolvedValue([]);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getAvailability', () => {
    it('reports a watch with a non-terminal trade as unavailable', async () => {
      prisma.watch.findFirst.mockResolvedValue({
        id: 'watch-1',
        trades: [{ state: 'ESCROW_FUNDED' }],
      });

      const result = await service.getAvailability('watch-1');

      expect(result.available).toBe(false);
      expect(result.status).toBe(WatchStatus.IN_TRADE);
    });

    it('throws 404 for an unknown watch', async () => {
      prisma.watch.findUnique.mockResolvedValue(null);

      await expect(service.getAvailability('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
