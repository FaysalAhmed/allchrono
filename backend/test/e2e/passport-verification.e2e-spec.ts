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
});
