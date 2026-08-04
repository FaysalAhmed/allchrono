import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { GENESIS_PREV_HASH, PassportSigner } from './passport-signer.service';
import { PassportService } from './passport.service';

describe('PassportService', () => {
  let service: PassportService;
  let signer: PassportSigner;
  let prisma: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    passport: { findUnique: jest.Mock };
    ledgerEntry: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };

  const SIGNER_ID = 'signer-id';

  function buildEntry({
    id,
    type,
    payload,
    prevHash,
    createdAt,
  }: {
    id: string;
    type: string;
    payload: Record<string, unknown>;
    prevHash: string;
    createdAt: Date;
  }) {
    const thisHash = signer.hashEntry({
      type,
      payload,
      signer: SIGNER_ID,
      createdAt,
    });
    return {
      id,
      passportId: 'passport-1',
      eventId: `event-${id}`,
      type,
      payload,
      signer: SIGNER_ID,
      prevHash,
      thisHash,
      createdAt,
    };
  }

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn((callback) => callback(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'passport-1' }]),
      passport: { findUnique: jest.fn() },
      ledgerEntry: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };

    signer = new PassportSigner(SIGNER_ID);

    const moduleRef = await Test.createTestingModule({
      providers: [
        PassportService,
        { provide: PrismaService, useValue: prisma },
        { provide: PassportSigner, useValue: signer },
      ],
    }).compile();

    service = moduleRef.get(PassportService);
  });

  describe('appendEntry', () => {
    it('seeds the genesis prevHash on the first entry and hashes the entry content', async () => {
      prisma.ledgerEntry.findFirst.mockResolvedValue(null);
      prisma.ledgerEntry.create.mockResolvedValue({ id: 'entry-1' });

      await service.appendEntry(
        'passport-1',
        'AUTHENTICATED',
        {
          verdict: 'PASS',
        },
        'event-1',
      );

      const data = prisma.ledgerEntry.create.mock.calls[0][0].data;
      const expectedHash = signer.hashEntry({
        type: data.type,
        payload: data.payload,
        signer: data.signer,
        createdAt: data.createdAt,
      });

      expect(data.prevHash).toBe(GENESIS_PREV_HASH);
      expect(data.signer).toBe(SIGNER_ID);
      expect(data.eventId).toBe('event-1');
      expect(data.thisHash).toBe(expectedHash);
      expect(data.thisHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('chains the new entry to the previous entry thisHash', async () => {
      const createdAt = new Date('2026-01-01T00:00:00Z');
      const previous = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt,
      });

      prisma.ledgerEntry.findFirst.mockResolvedValue({
        thisHash: previous.thisHash,
      });
      prisma.ledgerEntry.create.mockResolvedValue({ id: 'entry-2' });

      await service.appendEntry(
        'passport-1',
        'SERVICED',
        { note: 'polish' },
        'event-2',
      );

      const data = prisma.ledgerEntry.create.mock.calls[0][0].data;
      expect(data.prevHash).toBe(previous.thisHash);
    });

    it('serializes appends by locking the passport row', async () => {
      prisma.ledgerEntry.findFirst.mockResolvedValue(null);
      prisma.ledgerEntry.create.mockResolvedValue({ id: 'entry-1' });

      await service.appendEntry('passport-1', 'AUTHENTICATED', {}, 'event-1');

      expect(prisma.$queryRaw).toHaveBeenCalled();
    });

    it('rejects unsupported entry types', async () => {
      await expect(
        // @ts-expect-error deliberately passing an invalid type
        service.appendEntry('passport-1', 'NOT_A_TYPE', {}, 'event-1'),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws 404 when the passport does not exist', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(
        service.appendEntry('missing', 'AUTHENTICATED', {}, 'event-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('is idempotent: a repeated eventId returns the existing entry', async () => {
      const existing = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      prisma.ledgerEntry.findUnique.mockResolvedValue(existing);

      const result = await service.appendEntry(
        'passport-1',
        'AUTHENTICATED',
        { verdict: 'PASS' },
        'event-1',
      );

      expect(result).toBe(existing);
      expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
    });

    it('rejects a replayed eventId with a different body as a conflict', async () => {
      const existing = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      prisma.ledgerEntry.findUnique.mockResolvedValue(existing);

      await expect(
        service.appendEntry(
          'passport-1',
          'AUTHENTICATED',
          { verdict: 'FAIL' },
          'event-1',
        ),
      ).rejects.toThrow(ConflictException);
      expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
    });

    it('recovers a raced duplicate eventId by returning the committed row', async () => {
      const existing = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      const uniqueViolation = Object.assign(new Error('unique'), {
        code: 'P2002',
      });
      prisma.ledgerEntry.create.mockRejectedValue(uniqueViolation);
      prisma.ledgerEntry.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existing);

      const result = await service.appendEntry(
        'passport-1',
        'AUTHENTICATED',
        { verdict: 'PASS' },
        'event-1',
      );

      expect(result).toBe(existing);
    });
  });

  describe('getBySerial', () => {
    it('returns the chain with verified=true when every hash matches', async () => {
      const t1 = new Date('2026-01-01T00:00:00Z');
      const t2 = new Date('2026-01-02T00:00:00Z');
      const entry1 = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: t1,
      });
      const entry2 = buildEntry({
        id: 'entry-2',
        type: 'TRANSFERRED',
        payload: { to: 'buyer-1' },
        prevHash: entry1.thisHash,
        createdAt: t2,
      });

      prisma.passport.findUnique.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
        entries: [entry1, entry2],
      });

      const result = await service.getBySerial('SN-001');

      expect(result.serial).toBe('SN-001');
      expect(result.verified).toBe(true);
      expect(result.entries.map((e) => e.id)).toEqual(['entry-1', 'entry-2']);
    });

    it('verifies a chain whose entries arrive out of order (same-millisecond appends)', async () => {
      const t = new Date('2026-01-01T00:00:00Z');
      const entry1 = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: t,
      });
      const entry2 = buildEntry({
        id: 'entry-2',
        type: 'TRANSFERRED',
        payload: { to: 'buyer-1' },
        prevHash: entry1.thisHash,
        createdAt: t,
      });

      prisma.passport.findUnique.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
        entries: [entry2, entry1],
      });

      const result = await service.getBySerial('SN-001');

      expect(result.verified).toBe(true);
      expect(result.entries.map((e) => e.id)).toEqual(['entry-1', 'entry-2']);
    });

    it('returns verified=false when two entries share a prevHash (fork)', async () => {
      const t = new Date('2026-01-01T00:00:00Z');
      const entry1 = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: t,
      });
      const fork = buildEntry({
        id: 'entry-2',
        type: 'SERVICED',
        payload: { note: 'polish' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: t,
      });

      prisma.passport.findUnique.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
        entries: [entry1, fork],
      });

      const result = await service.getBySerial('SN-001');

      expect(result.verified).toBe(false);
    });

    it('returns verified=false for a tampered thisHash without throwing', async () => {
      const createdAt = new Date('2026-01-01T00:00:00Z');
      const entry = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt,
      });
      const tampered = { ...entry, thisHash: 'a'.repeat(64) };

      prisma.passport.findUnique.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
        entries: [tampered],
      });

      const result = await service.getBySerial('SN-001');

      expect(result.verified).toBe(false);
      expect(result.entries).toHaveLength(1);
    });

    it('returns verified=false when a prevHash link is broken', async () => {
      const t1 = new Date('2026-01-01T00:00:00Z');
      const t2 = new Date('2026-01-02T00:00:00Z');
      const entry1 = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: t1,
      });
      const entry2 = buildEntry({
        id: 'entry-2',
        type: 'TRANSFERRED',
        payload: { to: 'buyer-1' },
        prevHash: entry1.thisHash,
        createdAt: t2,
      });
      const broken = { ...entry2, prevHash: 'b'.repeat(64) };

      prisma.passport.findUnique.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
        entries: [entry1, broken],
      });

      const result = await service.getBySerial('SN-001');

      expect(result.verified).toBe(false);
    });

    it('detects a payload edited after the entry was written', async () => {
      const t1 = new Date('2026-01-01T00:00:00Z');
      const t2 = new Date('2026-01-02T00:00:00Z');
      const entry1 = buildEntry({
        id: 'entry-1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        prevHash: GENESIS_PREV_HASH,
        createdAt: t1,
      });
      const entry2 = buildEntry({
        id: 'entry-2',
        type: 'TRANSFERRED',
        payload: { to: 'buyer-1' },
        prevHash: entry1.thisHash,
        createdAt: t2,
      });
      const tampered = { ...entry2, payload: { to: 'buyer-2' } };

      prisma.passport.findUnique.mockResolvedValue({
        id: 'passport-1',
        serialNumber: 'SN-001',
        entries: [entry1, tampered],
      });

      const result = await service.getBySerial('SN-001');

      expect(result.verified).toBe(false);
    });

    it('throws 404 when the passport does not exist', async () => {
      prisma.passport.findUnique.mockResolvedValue(null);

      await expect(service.getBySerial('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
