import { PrismaClient, Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const COMMISSION_RATE = 0.07;
const DEMO_PASSWORD = 'password123';
const GENESIS = '0'.repeat(64);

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
  return createHash('sha256').update(input).digest('hex');
}

function commission(gross: number): number {
  return Math.round(gross * COMMISSION_RATE * 100) / 100;
}

function netPayout(gross: number): number {
  return Math.round((gross - commission(gross)) * 100) / 100;
}

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

type LedgerSeed = {
  type: string;
  payload: Record<string, unknown>;
  signer: string;
  createdAt: Date;
};

function buildChain(entries: LedgerSeed[]) {
  const rows = [];
  let prevHash = GENESIS;
  for (const entry of entries) {
    const body = {
      type: entry.type,
      payload: entry.payload,
      signer: entry.signer,
      createdAt: entry.createdAt.toISOString(),
    };
    const thisHash = sha256(JSON.stringify(canonical(body)));
    rows.push({
      type: entry.type,
      payload: entry.payload as unknown as Prisma.InputJsonValue,
      signer: entry.signer,
      createdAt: entry.createdAt,
      prevHash,
      thisHash,
    });
    prevHash = thisHash;
  }
  return rows;
}

async function main() {
  const password = bcrypt.hashSync(DEMO_PASSWORD, 10);

  const seller = await prisma.user.upsert({
    where: { email: 'seller@allchrono.test' },
    update: { password },
    create: {
      email: 'seller@allchrono.test',
      password,
      firstName: 'Alice',
      lastName: 'Seller',
      roles: ['SELLER'],
    },
  });

  const buyer = await prisma.user.upsert({
    where: { email: 'buyer@allchrono.test' },
    update: { password },
    create: {
      email: 'buyer@allchrono.test',
      password,
      firstName: 'Bob',
      lastName: 'Buyer',
      roles: ['BUYER'],
    },
  });

  const authenticator = await prisma.user.upsert({
    where: { email: 'auth@allchrono.test' },
    update: { password },
    create: {
      email: 'auth@allchrono.test',
      password,
      firstName: 'Carol',
      lastName: 'Authenticator',
      roles: ['AUTHENTICATOR'],
    },
  });

  const watches = [
    {
      referenceNumber: 'REF-ROLEX-0001',
      serialNumber: 'AC-00001',
      brand: 'Rolex',
      model: 'Submariner Date 126610LN',
      askingPrice: 12500,
      condition: 'MINT',
      photos: ['https://cdn.allchrono.test/rolex-1.jpg'],
    },
    {
      referenceNumber: 'REF-OMEGA-0002',
      serialNumber: 'AC-00002',
      brand: 'Omega',
      model: 'Speedmaster Professional 310.30.42.50.01.002',
      askingPrice: 7600,
      condition: 'EXCELLENT',
      photos: ['https://cdn.allchrono.test/omega-2.jpg'],
    },
    {
      referenceNumber: 'REF-PATEK-0003',
      serialNumber: 'AC-00003',
      brand: 'Patek Philippe',
      model: 'Nautilus 5711/1A-010',
      askingPrice: 48000,
      condition: 'VERY_GOOD',
      photos: ['https://cdn.allchrono.test/patek-3.jpg'],
    },
  ];

  const passportIds: string[] = [];
  const watchIds: string[] = [];

  for (const watch of watches) {
    const passport = await prisma.passport.upsert({
      where: { serialNumber: watch.serialNumber },
      update: {},
      create: { serialNumber: watch.serialNumber },
    });
    passportIds.push(passport.id);

    const created = await prisma.watch.upsert({
      where: { referenceNumber: watch.referenceNumber },
      update: {},
      create: {
        referenceNumber: watch.referenceNumber,
        serialNumber: watch.serialNumber,
        brand: watch.brand,
        model: watch.model,
        askingPrice: new Prisma.Decimal(watch.askingPrice),
        condition: watch.condition,
        photos: watch.photos as unknown as Prisma.InputJsonValue,
        sellerId: seller.id,
        passportId: passport.id,
      },
    });
    watchIds.push(created.id);
  }

  await prisma.trade.deleteMany({
    where: { watchId: { in: watchIds } },
  });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET session_replication_role = replica');
    await tx.ledgerEntry.deleteMany({
      where: { passportId: { in: passportIds } },
    });
    await tx.$executeRawUnsafe('SET session_replication_role = origin');
  });

  const draftTrade = await prisma.trade.create({
    data: {
      watchId: watchIds[0],
      sellerId: seller.id,
      buyerId: buyer.id,
      state: 'DRAFT',
      grossPrice: watches[0].askingPrice,
      commission: commission(watches[0].askingPrice),
      netPayout: netPayout(watches[0].askingPrice),
    },
  });

  const shippedTrade = await prisma.trade.create({
    data: {
      watchId: watchIds[1],
      sellerId: seller.id,
      buyerId: buyer.id,
      state: 'SHIPPED',
      grossPrice: watches[1].askingPrice,
      commission: commission(watches[1].askingPrice),
      netPayout: netPayout(watches[1].askingPrice),
      buyerFundedAmount: watches[1].askingPrice,
      trackingNumber: 'TRK-OMEGA-88231',
      shippedAt: daysFromNow(-1),
      shipmentSlaDeadline: daysFromNow(2),
    },
  });

  const releasedTrade = await prisma.trade.create({
    data: {
      watchId: watchIds[2],
      sellerId: seller.id,
      buyerId: buyer.id,
      state: 'RELEASED',
      grossPrice: watches[2].askingPrice,
      commission: commission(watches[2].askingPrice),
      netPayout: netPayout(watches[2].askingPrice),
      buyerFundedAmount: watches[2].askingPrice,
      trackingNumber: 'TRK-PATEK-99314',
      shippedAt: daysFromNow(-9),
      deliveredAt: daysFromNow(-2),
      releasedAt: daysFromNow(-1),
      shipmentSlaDeadline: daysFromNow(-7),
      disputeDeadline: daysFromNow(12),
    },
  });

  await prisma.authenticationReport.create({
    data: {
      tradeId: releasedTrade.id,
      authenticatorId: authenticator.id,
      verdict: 'PASS',
      notes: 'Authenticated against factory records',
      photoHashes: ['sha256:0f3f6b2c'],
    },
  });

  const createdAt = daysFromNow(-90);
  const ledger = [
    {
      passportId: passportIds[0],
      entries: buildChain([
        {
          type: 'CREATED',
          payload: {
            brand: watches[0].brand,
            model: watches[0].model,
            serialNumber: watches[0].serialNumber,
          },
          signer: 'allchrono-signer',
          createdAt,
        },
      ]),
    },
    {
      passportId: passportIds[1],
      entries: buildChain([
        {
          type: 'CREATED',
          payload: {
            brand: watches[1].brand,
            model: watches[1].model,
            serialNumber: watches[1].serialNumber,
          },
          signer: 'allchrono-signer',
          createdAt,
        },
        {
          type: 'AUTHENTICATED',
          payload: {
            verdict: 'PASS',
            referenceNumber: watches[1].referenceNumber,
          },
          signer: 'allchrono-signer',
          createdAt: daysFromNow(-3),
        },
      ]),
    },
    {
      passportId: passportIds[2],
      entries: buildChain([
        {
          type: 'CREATED',
          payload: {
            brand: watches[2].brand,
            model: watches[2].model,
            serialNumber: watches[2].serialNumber,
          },
          signer: 'allchrono-signer',
          createdAt,
        },
        {
          type: 'AUTHENTICATED',
          payload: {
            verdict: 'PASS',
            referenceNumber: watches[2].referenceNumber,
          },
          signer: 'allchrono-signer',
          createdAt: daysFromNow(-20),
        },
        {
          type: 'SERVICED',
          payload: {
            serviceCenter: 'AllChrono Watch Services',
            serviceType: 'Full service',
          },
          signer: 'allchrono-signer',
          createdAt: daysFromNow(-5),
        },
      ]),
    },
  ];

  for (const group of ledger) {
    for (const entry of group.entries) {
      await prisma.ledgerEntry.create({
        data: { ...entry, passportId: group.passportId },
      });
    }
  }

  console.log('Seed complete:');
  console.log(
    `  Users: seller=${seller.email}, buyer=${buyer.email}, authenticator=${authenticator.email} (password: ${DEMO_PASSWORD})`,
  );
  console.log(`  Trades: draft=${draftTrade.id}, shipped=${shippedTrade.id}, released=${releasedTrade.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
