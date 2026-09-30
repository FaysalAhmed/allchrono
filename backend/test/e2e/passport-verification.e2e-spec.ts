/**
 * Issue #74 — Validate Cryptographic Service Passport
 *
 * Comprehensive e2e tests covering every item on the verification checklist:
 *
 * 1. **Public Verification Lookup** — GET /passport/by-serial/:serial is
 *    accessible without an Authorization header and recalculates the full
 *    hash-chain on every read.
 * 2. **Append-Only Database Constraint** — A BEFORE UPDATE OR DELETE trigger
 *    on ledger_entries rejects any mutation at the SQL level.
 * 3. **Tamper Resilience** — Manually inserting an entry with a wrong
 *    thisHash, prevHash, or payload causes `verified: false` in the response
 *    without throwing a 500.
 * 4. **Canonical JSON Hashing** — The SHA-256 digest is deterministic: the
 *    same semantic payload with a different key order always yields the same
 *    hash.
 * 5. **Pagination** — offset/limit query params slice the entry list correctly.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AppModule } from '../../src/app.module';
import { PassportService } from '../../src/passport/passport.service';
import {
  GENESIS_PREV_HASH,
  PassportSigner,
} from '../../src/passport/passport-signer.service';

jest.setTimeout(30_000);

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

  // ──────────────────────────────────────────────────────────────────────
  // 1. Public Verification Lookup
  // ──────────────────────────────────────────────────────────────────────

  describe('Public verification lookup', () => {
    it('returns verified=true for an intact hash chain via the public endpoint', async () => {
      await passportService.appendEntry(
        passportId,
        'AUTHENTICATED',
        { verdict: 'PASS' },
        `e2e-${runId}-auth-1`,
      );
      await passportService.appendEntry(
        passportId,
        'SERVICED',
        { service: 'Full service' },
        `e2e-${runId}-svc-1`,
      );
      await passportService.appendEntry(
        passportId,
        'TRANSFERRED',
        { from: 'seller-a', to: 'buyer-b' },
        `e2e-${runId}-xfer-1`,
      );

      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}`)
        .expect(200);

      expect(res.body.verified).toBe(true);
      expect(res.body.entries).toHaveLength(3);
      expect(res.body.serial).toBe(serial);

      // Genesis link: first entry prevHash must be the 64-zero anchor.
      expect(res.body.entries[0].prevHash).toBe(GENESIS_PREV_HASH);

      // Chaining: each subsequent entry prevHash must equal the previous
      // entry's thisHash.
      for (let i = 1; i < res.body.entries.length; i++) {
        expect(res.body.entries[i].prevHash).toBe(
          res.body.entries[i - 1].thisHash,
        );
      }
    });

    it('is accessible without an Authorization header (public endpoint)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}`)
        .expect(200);

      // If auth were required the endpoint would return 401, not 200.
      expect(res.body.verified).toBeDefined();
    });

    it('returns 404 for a non-existent serial', async () => {
      await request(app.getHttpServer())
        .get('/passport/by-serial/DOES-NOT-EXIST')
        .expect(404);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // 2. Append-Only Database Constraint
  // ──────────────────────────────────────────────────────────────────────

  describe('Append-only database constraint', () => {
    it('rejects UPDATE on ledger_entries via the BEFORE UPDATE trigger', async () => {
      const entry = await prisma.ledgerEntry.findFirst({
        where: { passportId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      expect(entry).toBeDefined();

      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE "ledger_entries" SET "type" = 'SERVICED' WHERE "id" = $1`,
          entry!.id,
        ),
      ).rejects.toThrow();
    });

    it('rejects DELETE on ledger_entries via the BEFORE DELETE trigger', async () => {
      const entry = await prisma.ledgerEntry.findFirst({
        where: { passportId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      expect(entry).toBeDefined();

      await expect(
        prisma.$executeRawUnsafe(
          `DELETE FROM "ledger_entries" WHERE "id" = $1`,
          entry!.id,
        ),
      ).rejects.toThrow();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // 3. Tamper Resilience (verified: false without 500)
  // ──────────────────────────────────────────────────────────────────────

  describe('Tamper resilience', () => {
    it('returns verified=false for a wrong thisHash without throwing', async () => {
      const last = await prisma.ledgerEntry.findFirst({
        where: { passportId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });

      await prisma.ledgerEntry.create({
        data: {
          passportId,
          type: 'SERVICED',
          payload: { note: 'tampered-thisHash' },
          signer: signer.getSignerId(),
          prevHash: last!.thisHash,
          thisHash: 'f'.repeat(64),
          eventId: `e2e-tamper-th-${runId}`,
        },
      });

      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}`)
        .expect(200);

      expect(res.body.verified).toBe(false);
      // The endpoint must still return the entries array, not crash.
      expect(Array.isArray(res.body.entries)).toBe(true);
    });

    it('returns verified=false for a wrong prevHash without throwing', async () => {
      // Insert an entry whose prevHash does not match the chain tail, creating
      // a broken link. The anti-fork unique index is on (passportId, prevHash)
      // so we use a distinct prevHash that still avoids collision.
      const brokenPrev = 'a'.repeat(64);

      await prisma.ledgerEntry.create({
        data: {
          passportId,
          type: 'REJECTED',
          payload: { reason: 'broken-link' },
          signer: signer.getSignerId(),
          prevHash: brokenPrev,
          thisHash: signer.hashEntry({
            type: 'REJECTED',
            payload: { reason: 'broken-link' },
            signer: signer.getSignerId(),
            createdAt: new Date(),
          }),
          eventId: `e2e-tamper-prev-${runId}`,
        },
      });

      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}`)
        .expect(200);

      expect(res.body.verified).toBe(false);
    });

    it('returns verified=false for an edited payload without throwing', async () => {
      // Append a legitimate entry, then INSERT a second row with the same
      // chain position but a different payload and a recomputed thisHash that
      // matches the tampered content. This simulates a superuser editing the
      // payload and re-signing. The original entry is still in the chain, so
      // the forged entry creates a fork (shared prevHash), which the walk
      // detects immediately.
      const tail = await prisma.ledgerEntry.findFirst({
        where: { passportId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });

      await prisma.ledgerEntry.create({
        data: {
          passportId,
          type: 'TRANSFERRED',
          payload: { to: 'forged-owner' },
          signer: signer.getSignerId(),
          prevHash: tail!.thisHash,
          thisHash: signer.hashEntry({
            type: 'TRANSFERRED',
            payload: { to: 'forged-owner' },
            signer: signer.getSignerId(),
            createdAt: new Date(),
          }),
          eventId: `e2e-tamper-payload-${runId}`,
        },
      });

      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}`)
        .expect(200);

      expect(res.body.verified).toBe(false);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // 4. Canonical JSON Hashing
  // ──────────────────────────────────────────────────────────────────────

  describe('Canonical JSON hashing', () => {
    it('produces identical hashes for the same content regardless of key order', () => {
      const date = new Date('2026-03-15T10:30:00.000Z');
      const hashA = signer.hashEntry({
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS', examiner: 'Dr. Smith' },
        signer: 'signer-xyz',
        createdAt: date,
      });
      const hashB = signer.hashEntry({
        type: 'AUTHENTICATED',
        payload: { examiner: 'Dr. Smith', verdict: 'PASS' },
        signer: 'signer-xyz',
        createdAt: date,
      });

      expect(hashA).toBe(hashB);
      expect(hashA).toMatch(/^[0-9a-f]{64}$/);
    });

    it('produces different hashes when the payload actually differs', () => {
      const date = new Date('2026-03-15T10:30:00.000Z');
      const hashA = signer.hashEntry({
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
        signer: 'signer-xyz',
        createdAt: date,
      });
      const hashB = signer.hashEntry({
        type: 'AUTHENTICATED',
        payload: { verdict: 'FAIL' },
        signer: 'signer-xyz',
        createdAt: date,
      });

      expect(hashA).not.toBe(hashB);
    });

    it('normalizes Date objects to ISO strings in the canonical form', () => {
      const canonical = signer.canonicalize({
        at: new Date('2026-06-01T00:00:00.000Z'),
      });
      expect(canonical).toBe('{"at":"2026-06-01T00:00:00.000Z"}');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // 5. Pagination
  // ──────────────────────────────────────────────────────────────────────

  describe('Pagination', () => {
    it('returns a slice of entries with offset and limit', async () => {
      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}?offset=1&limit=2`)
        .expect(200);

      expect(res.body.entries).toHaveLength(2);
      expect(res.body.pagination).toMatchObject({
        total: expect.any(Number),
        offset: 1,
        limit: 2,
      });
    });

    it('returns an empty array when offset exceeds total entries', async () => {
      const res = await request(app.getHttpServer())
        .get(`/passport/by-serial/${serial}?offset=999&limit=10`)
        .expect(200);

      expect(res.body.entries).toHaveLength(0);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // 6. Idempotent replay
  // ──────────────────────────────────────────────────────────────────────

  describe('Idempotent replay', () => {
    it('returns the existing entry when the same eventId is reused with matching body', async () => {
      const eventId = `e2e-idem-${runId}`;

      const first = await passportService.appendEntry(
        passportId,
        'AUTHENTICATED',
        { verdict: 'PASS' },
        eventId,
      );
      const second = await passportService.appendEntry(
        passportId,
        'AUTHENTICATED',
        { verdict: 'PASS' },
        eventId,
      );

      expect(first.id).toBe(second.id);
    });

    it('rejects a replayed eventId with a different body as 409 Conflict', async () => {
      const eventId = `e2e-conflict-${runId}`;

      await passportService.appendEntry(
        passportId,
        'SERVICED',
        { service: 'basic' },
        eventId,
      );

      await expect(
        passportService.appendEntry(
          passportId,
          'SERVICED',
          { service: 'premium' },
          eventId,
        ),
      ).rejects.toThrow();
    });
  });
});
