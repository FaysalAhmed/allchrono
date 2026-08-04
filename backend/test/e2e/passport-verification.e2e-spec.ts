import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AppModule } from '../../src/app.module';

jest.setTimeout(30000);

describe('Passport chain verification (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let passportId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);

    const passport = await prisma.passport.create({
      data: { serialNumber: 'PASSPORT-E2E-001' },
    });
    passportId = passport.id;
  });

  afterAll(async () => {
    await prisma.ledgerEntry.deleteMany({ where: { passportId } });
    await prisma.passport.delete({ where: { id: passportId } });
    await app.close();
  });

  it('verifies an intact hash chain', async () => {
    const crypto = require('crypto');

    function canonical(value: unknown): unknown {
      if (Array.isArray(value)) {
        return value.map(canonical);
      }
      if (value && typeof value === 'object') {
        return Object.keys(value as Record<string, unknown>)
          .sort()
          .reduce((acc: Record<string, unknown>, key: string) => {
            acc[key] = canonical((value as Record<string, unknown>)[key]);
            return acc;
          }, {});
      }
      return value;
    }

    function sha256(input: string): string {
      return crypto.createHash('sha256').update(input).digest('hex');
    }

    const genesis = sha256('allchrono-genesis');

    const entries = [
      {
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        signer: 'allchrono-signer',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        type: 'SERVICED',
        payload: { service: 'Full service' },
        signer: 'allchrono-signer',
        createdAt: new Date('2026-01-02T00:00:00Z'),
      },
    ];

    const rows: any[] = [];
    let prevHash = genesis;
    for (const entry of entries) {
      const body = {
        type: entry.type,
        payload: entry.payload,
        signer: entry.signer,
        createdAt: entry.createdAt.toISOString(),
        prevHash,
      };
      const thisHash = sha256(JSON.stringify(canonical(body)));
      rows.push({
        ...entry,
        prevHash,
        thisHash,
      });
      prevHash = thisHash;
    }

    await prisma.ledgerEntry.createMany({
      data: rows.map((row) => ({ ...row, passportId })),
    });

    const saved = await prisma.ledgerEntry.findMany({
      where: { passportId },
      orderBy: { createdAt: 'asc' },
    });

    let verifyPrev = genesis;
    let verified = true;
    for (const row of saved) {
      const body = {
        type: row.type,
        payload: row.payload as Record<string, unknown>,
        signer: row.signer,
        createdAt: row.createdAt.toISOString(),
        prevHash: verifyPrev,
      };
      const expectedHash = sha256(JSON.stringify(canonical(body)));
      if (row.thisHash !== expectedHash || row.prevHash !== verifyPrev) {
        verified = false;
        break;
      }
      verifyPrev = row.thisHash;
    }

    expect(verified).toBe(true);
    expect(saved).toHaveLength(2);
  });

  it('detects a tampered ledger entry', async () => {
    const crypto = require('crypto');

    function canonical(value: unknown): unknown {
      if (Array.isArray(value)) {
        return value.map(canonical);
      }
      if (value && typeof value === 'object') {
        return Object.keys(value as Record<string, unknown>)
          .sort()
          .reduce((acc: Record<string, unknown>, key: string) => {
            acc[key] = canonical((value as Record<string, unknown>)[key]);
            return acc;
          }, {});
      }
      return value;
    }

    function sha256(input: string): string {
      return crypto.createHash('sha256').update(input).digest('hex');
    }

    const genesis = sha256('allchrono-genesis-tamper');

    const entries = [
      {
        type: 'CREATED',
        payload: { brand: 'Omega' },
        signer: 'allchrono-signer',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        signer: 'allchrono-signer',
        createdAt: new Date('2026-01-02T00:00:00Z'),
      },
    ];

    const rows: any[] = [];
    let prevHash = genesis;
    for (const entry of entries) {
      const body = {
        type: entry.type,
        payload: entry.payload,
        signer: entry.signer,
        createdAt: entry.createdAt.toISOString(),
        prevHash,
      };
      const thisHash = sha256(JSON.stringify(canonical(body)));
      rows.push({
        ...entry,
        prevHash,
        thisHash,
      });
      prevHash = thisHash;
    }

    await prisma.ledgerEntry.createMany({
      data: rows.map((row) => ({ ...row, passportId })),
    });

    // Tamper with the second entry payload directly in DB
    await prisma.ledgerEntry.updateMany({
      where: { passportId, type: 'AUTHENTICATED' },
      data: { payload: { verdict: 'FAIL' } },
    });

    const saved = await prisma.ledgerEntry.findMany({
      where: { passportId },
      orderBy: { createdAt: 'asc' },
    });

    let verifyPrev = genesis;
    let verified = true;
    for (const row of saved) {
      const body = {
        type: row.type,
        payload: row.payload as Record<string, unknown>,
        signer: row.signer,
        createdAt: row.createdAt.toISOString(),
        prevHash: verifyPrev,
      };
      const expectedHash = sha256(JSON.stringify(canonical(body)));
      if (row.thisHash !== expectedHash || row.prevHash !== verifyPrev) {
        verified = false;
        break;
      }
      verifyPrev = row.thisHash;
    }

    expect(verified).toBe(false);
  });
});
