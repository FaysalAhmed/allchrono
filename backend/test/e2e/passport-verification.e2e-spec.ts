import { Test } from '@nestjs/testing';
import { INestApplication, ForbiddenException } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AppModule } from '../../src/app.module';
import { PassportService } from '../../src/passport/passport.service';
import {
  GENESIS_PREV_HASH,
  PassportSigner,
} from '../../src/passport/passport-signer.service';

jest.setTimeout(30000);

describe('Passport chain verification (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let passportService: PassportService;
  let signer: PassportSigner;
  let passportId: string;

  const runId = Date.now();
  const serial = `PASSPORT-E2E-${runId}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    passportService = moduleRef.get(PassportService);
    signer = moduleRef.get(PassportSigner);

    const passport = await prisma.passport.create({
      data: { serialNumber: serial },
    });
    passportId = passport.id;
  });

  afterAll(async () => {
    // ledger_entries is append-only; disable the trigger just long enough to
    // clean up the rows this suite created, then re-enable it.
    await prisma.$executeRawUnsafe(
      'ALTER TABLE "ledger_entries" DISABLE TRIGGER "trg_ledger_entries_append_only"',
    );
    await prisma.ledgerEntry.deleteMany({ where: { passportId } });
    await prisma.$executeRawUnsafe(
      'ALTER TABLE "ledger_entries" ENABLE TRIGGER "trg_ledger_entries_append_only"',
    );
    await prisma.passport.delete({ where: { id: passportId } });
    await app.close();
  });

  it('returns verified=true for an intact hash chain via the public endpoint', async () => {
    await passportService.appendEntry(
      passportId,
      'AUTHENTICATED',
      { verdict: 'PASS' },
      `e2e-passport-${runId}-1`,
    );
    await passportService.appendEntry(
      passportId,
      'SERVICED',
      { service: 'Full service' },
      `e2e-passport-${runId}-2`,
    );

    const res = await request(app.getHttpServer())
      .get(`/passport/by-serial/${serial}`)
      .expect(200);

    expect(res.body.verified).toBe(true);
    expect(res.body.entries).toHaveLength(2);
    expect(res.body.entries[0].prevHash).toBe(GENESIS_PREV_HASH);
    expect(res.body.entries[1].prevHash).toBe(res.body.entries[0].thisHash);
  });

  it('returns verified=false for an inconsistent row, without throwing', async () => {
    // The append-only trigger forbids UPDATE/DELETE on ledger_entries, so a
    // tampered row is simulated by INSERTing an entry whose thisHash does not
    // match its canonical content. INSERTs are allowed; chain verification on
    // read must fail.
    const last = await prisma.ledgerEntry.findFirst({
      where: { passportId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    await prisma.ledgerEntry.create({
      data: {
        passportId,
        type: 'TRANSFERRED',
        payload: { to: 'tampered-owner' },
        signer: signer.getSignerId(),
        prevHash: last!.thisHash,
        thisHash: 'f'.repeat(64),
        eventId: `e2e-passport-tamper-${runId}`,
      },
    });

    const res = await request(app.getHttpServer())
      .get(`/passport/by-serial/${serial}`)
      .expect(200);

    expect(res.body.verified).toBe(false);
  });

  it('is accessible without an authentication header (public endpoint)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/passport/by-serial/${serial}`)
      .expect(200);

    expect(res.body.serial).toBe(serial);
    expect(typeof res.body.verified).toBe('boolean');
    expect(Array.isArray(res.body.entries)).toBe(true);
    expect(res.body.pagination).toBeDefined();
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(1);
  });

  it('rejects UPDATE on ledger_entries via the append-only trigger', async () => {
    const entry = await prisma.ledgerEntry.findFirst({
      where: { passportId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "ledger_entries" SET "type" = 'REJECTED' WHERE "id" = $1`,
        entry!.id,
      ),
    ).rejects.toThrow(/append-only/);
  });

  it('rejects DELETE on ledger_entries via the append-only trigger', async () => {
    const entry = await prisma.ledgerEntry.findFirst({
      where: { passportId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    await expect(
      prisma.$executeRawUnsafe(
        `DELETE FROM "ledger_entries" WHERE "id" = $1`,
        entry!.id,
      ),
    ).rejects.toThrow(/append-only/);
  });

  it('produces deterministic hashes via canonical JSON serialization', async () => {
    const content = {
      type: 'AUTHENTICATED',
      payload: { z: 'last', a: 'first' },
      signer: signer.getSignerId(),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    const hash1 = signer.hashEntry(content);
    const hash2 = signer.hashEntry({
      ...content,
      payload: { a: 'first', z: 'last' },
    });

    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns 404 for a non-existent serial', async () => {
    await request(app.getHttpServer())
      .get('/passport/by-serial/NON-EXISTENT-SERIAL')
      .expect(404);
  });

  it('supports idempotent replay: same eventId + same body returns cached entry', async () => {
    const eventId = `e2e-idempotent-replay-${runId}`;
    const type = 'RE_AUTHENTICATED';
    const payload = { verdict: 'PASS', reason: 'Re-check OK' };

    const first = await passportService.appendEntry(
      passportId,
      type,
      payload,
      eventId,
    );

    const second = await passportService.appendEntry(
      passportId,
      type,
      payload,
      eventId,
    );

    expect(second.id).toBe(first.id);
    expect(second.eventId).toBe(eventId);
  });

  it('returns 409 Conflict on same eventId with a different body', async () => {
    const eventId = `e2e-idempotent-conflict-${runId}`;
    const type = 'TRANSFERRED';

    await passportService.appendEntry(
      passportId,
      type,
      { to: 'owner-A' },
      eventId,
    );

    await expect(
      passportService.appendEntry(
        passportId,
        type,
        { to: 'owner-B' },
        eventId,
      ),
    ).rejects.toThrow(/Idempotency key already used/);
  });

  it('correctly tracks ownership via TRANSFERRED entries', async () => {
    const transferSerial = `PASSPORT-TRANSFER-${runId}`;
    const transferPassport = await prisma.passport.create({
      data: { serialNumber: transferSerial },
    });

    try {
      await passportService.appendEntry(
        transferPassport.id,
        'TRANSFERRED',
        { to: 'buyer-alice' },
        `e2e-transfer-${runId}-1`,
      );
      await passportService.appendEntry(
        transferPassport.id,
        'TRANSFERRED',
        { to: 'buyer-bob' },
        `e2e-transfer-${runId}-2`,
      );

      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${transferSerial}`)
        .expect(200);

      expect(res.body.verified).toBe(true);
      expect(res.body.currentOwnerId).toBe('buyer-bob');
      expect(res.body.entries).toHaveLength(2);
    } finally {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "ledger_entries" DISABLE TRIGGER "trg_ledger_entries_append_only"',
      );
      await prisma.ledgerEntry.deleteMany({
        where: { passportId: transferPassport.id },
      });
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "ledger_entries" ENABLE TRIGGER "trg_ledger_entries_append_only"',
      );
      await prisma.passport.delete({ where: { id: transferPassport.id } });
    }
  });

  it('returns paginated entries with offset and limit', async () => {
    const pageSerial = `PASSPORT-PAGE-${runId}`;
    const pagePassport = await prisma.passport.create({
      data: { serialNumber: pageSerial },
    });

    try {
      for (let i = 0; i < 5; i++) {
        await passportService.appendEntry(
          pagePassport.id,
          'SERVICED',
          { step: i + 1 },
          `e2e-page-${runId}-${i}`,
        );
      }

      const page1 = await request(app.getHttpServer())
        .get(`/passport/by-serial/${pageSerial}?offset=0&limit=2`)
        .expect(200);

      expect(page1.body.entries).toHaveLength(2);
      expect(page1.body.pagination).toEqual({ total: 5, offset: 0, limit: 2 });

      const page2 = await request(app.getHttpServer())
        .get(`/passport/by-serial/${pageSerial}?offset=2&limit=2`)
        .expect(200);

      expect(page2.body.entries).toHaveLength(2);
      expect(page2.body.entries[0].id).not.toBe(page1.body.entries[0].id);
    } finally {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "ledger_entries" DISABLE TRIGGER "trg_ledger_entries_append_only"',
      );
      await prisma.ledgerEntry.deleteMany({
        where: { passportId: pagePassport.id },
      });
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "ledger_entries" ENABLE TRIGGER "trg_ledger_entries_append_only"',
      );
      await prisma.passport.delete({ where: { id: pagePassport.id } });
    }
  });

  it('records a full lifecycle chain (AUTHENTICATED -> SERVICED -> RE_AUTHENTICATED -> TRANSFERRED)', async () => {
    const lifecycleSerial = `PASSPORT-LIFECYCLE-${runId}`;
    const lifecyclePassport = await prisma.passport.create({
      data: { serialNumber: lifecycleSerial },
    });

    try {
      const steps = [
        { type: 'AUTHENTICATED' as const, payload: { verdict: 'PASS' } },
        { type: 'SERVICED' as const, payload: { service: 'Full overhaul' } },
        {
          type: 'RE_AUTHENTICATED' as const,
          payload: { verdict: 'PASS', note: 'Post-service recheck' },
        },
        {
          type: 'TRANSFERRED' as const,
          payload: { from: 'seller-1', to: 'buyer-1' },
        },
      ];

      for (let i = 0; i < steps.length; i++) {
        await passportService.appendEntry(
          lifecyclePassport.id,
          steps[i].type,
          steps[i].payload,
          `e2e-lifecycle-${runId}-${i}`,
        );
      }

      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${lifecycleSerial}`)
        .expect(200);

      expect(res.body.verified).toBe(true);
      expect(res.body.entries).toHaveLength(4);
      expect(res.body.currentOwnerId).toBe('buyer-1');

      const types = res.body.entries.map((e: { type: string }) => e.type);
      expect(types).toEqual([
        'AUTHENTICATED',
        'SERVICED',
        'RE_AUTHENTICATED',
        'TRANSFERRED',
      ]);

      // Verify chain linking: each entry's prevHash equals the previous thisHash
      for (let i = 1; i < res.body.entries.length; i++) {
        expect(res.body.entries[i].prevHash).toBe(
          res.body.entries[i - 1].thisHash,
        );
      }
    } finally {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "ledger_entries" DISABLE TRIGGER "trg_ledger_entries_append_only"',
      );
      await prisma.ledgerEntry.deleteMany({
        where: { passportId: lifecyclePassport.id },
      });
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "ledger_entries" ENABLE TRIGGER "trg_ledger_entries_append_only"',
      );
      await prisma.passport.delete({ where: { id: lifecyclePassport.id } });
    }
  });

  it('every entry thisHash is a 64-char hex SHA-256 digest', async () => {
    const res = await request(app.getHttpServer())
      .get(`/passport/by-serial/${serial}`)
      .expect(200);

    for (const entry of res.body.entries) {
      expect(entry.thisHash).toMatch(/^[0-9a-f]{64}$/);
      expect(entry.prevHash).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('returns entries in chronological order (createdAt asc, id asc)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/passport/by-serial/${serial}`)
      .expect(200);

    const entries = res.body.entries;
    for (let i = 1; i < entries.length; i++) {
      const prev = entries[i - 1];
      const curr = entries[i];
      expect(
        prev.createdAt < curr.createdAt ||
          (prev.createdAt === curr.createdAt && prev.id < curr.id),
      ).toBe(true);
    }
  });
});
