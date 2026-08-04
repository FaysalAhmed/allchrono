import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  PassportEntryType,
  PassportService,
} from '../passport/passport.service';

const PASSWORD = 'demo-password';
const DAY = 24 * 60 * 60 * 1000;

interface SeedUser {
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
}

interface SeedWatch {
  referenceNumber: string;
  brand: string;
  model: string;
  askingPrice: number;
  condition: string;
  photos: string[];
  serialNumber: string;
}

interface SeedTrade {
  state: string;
  grossPrice: number;
  commission: number;
  netPayout: number;
  sellerId: string;
  buyerId: string;
  trackingNumber?: string;
  shippedAt?: Date;
  deliveredAt?: Date;
  releasedAt?: Date;
  disputeDeadline?: Date;
  idempotencyKey: string;
}

async function upsertUser(prisma: PrismaService, user: SeedUser) {
  return prisma.user.upsert({
    where: { email: user.email },
    update: {
      firstName: user.firstName,
      lastName: user.lastName,
      roles: user.roles,
    },
    create: {
      email: user.email,
      password: PASSWORD,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: user.roles,
    },
  });
}

async function ensureWatch(
  prisma: PrismaService,
  sellerId: string,
  watch: SeedWatch,
) {
  const existing = await prisma.watch.findUnique({
    where: { referenceNumber: watch.referenceNumber },
  });
  if (existing) {
    const passport = await prisma.passport.findUnique({
      where: { id: existing.passportId },
    });
    return { watch: existing, passport: passport! };
  }

  return prisma.$transaction(async (tx) => {
    const passport = await tx.passport.create({
      data: { serialNumber: watch.serialNumber },
    });
    const created = await tx.watch.create({
      data: {
        referenceNumber: watch.referenceNumber,
        brand: watch.brand,
        model: watch.model,
        askingPrice: watch.askingPrice,
        condition: watch.condition,
        photos: watch.photos,
        serialNumber: watch.serialNumber,
        sellerId,
        passportId: passport.id,
      },
    });
    return { watch: created, passport };
  });
}

async function ensureTrade(
  prisma: PrismaService,
  watchId: string,
  trade: SeedTrade,
) {
  const existing = await prisma.trade.findFirst({ where: { watchId } });
  if (existing) {
    return existing;
  }
  return prisma.trade.create({ data: { ...trade, watchId } });
}

async function ensureAuthReport(
  prisma: PrismaService,
  tradeId: string,
  authenticatorId: string,
) {
  return prisma.authenticationReport.upsert({
    where: { tradeId },
    update: {},
    create: {
      tradeId,
      verdict: 'PASS',
      notes: 'Authenticated against factory records',
      photoHashes: ['sha256:seed-photo-1'],
      authenticatorId,
    },
  });
}

interface PassportEvent {
  eventId: string;
  type: PassportEntryType;
  payload: Record<string, unknown>;
}

async function seedPassportEntries(
  passportService: PassportService,
  passportId: string,
  buyerId: string,
  authenticatorId: string,
) {
  const events: PassportEvent[] = [
    {
      eventId: `seed:passport:${passportId}:authenticated`,
      type: 'AUTHENTICATED',
      payload: { verdict: 'PASS', authenticatorId },
    },
    {
      eventId: `seed:passport:${passportId}:serviced`,
      type: 'SERVICED',
      payload: {
        service: 'Full movement service and pressure test',
        servicedAt: '2026-01-15T10:00:00.000Z',
      },
    },
    {
      eventId: `seed:passport:${passportId}:re-authenticated`,
      type: 'RE_AUTHENTICATED',
      payload: {
        verdict: 'PASS',
        authenticatorId,
        note: 'Pre-sale re-authentication',
      },
    },
    {
      eventId: `seed:passport:${passportId}:transferred`,
      type: 'TRANSFERRED',
      payload: { to: buyerId },
    },
  ];

  for (const event of events) {
    await passportService.appendEntry(
      passportId,
      event.type,
      event.payload,
      event.eventId,
    );
  }
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
  });
  const prisma = app.get(PrismaService);
  const passportService = app.get(PassportService);

  try {
    const seller = await upsertUser(prisma, {
      email: 'seller@allchrono.dev',
      firstName: 'Alex',
      lastName: 'Seller',
      roles: ['SELLER'],
    });
    const buyer = await upsertUser(prisma, {
      email: 'buyer@allchrono.dev',
      firstName: 'Maya',
      lastName: 'Buyer',
      roles: ['BUYER'],
    });
    const authenticator = await upsertUser(prisma, {
      email: 'authenticator@allchrono.dev',
      firstName: 'Ivy',
      lastName: 'Authenticator',
      roles: ['AUTHENTICATOR'],
    });

    const draft = await ensureWatch(prisma, seller.id, {
      referenceNumber: 'AC-REF-1001',
      brand: 'Rolex',
      model: 'Submariner Date 126610LN',
      askingPrice: 12000,
      condition: 'Excellent',
      photos: ['https://example.com/photos/rolex-submariner-1001.jpg'],
      serialNumber: 'AC-SN-0001',
    });

    const shipped = await ensureWatch(prisma, seller.id, {
      referenceNumber: 'AC-REF-2001',
      brand: 'Omega',
      model: 'Speedmaster Professional 310.30.42.50.01.001',
      askingPrice: 15000,
      condition: 'Good',
      photos: ['https://example.com/photos/omega-speedmaster-2001.jpg'],
      serialNumber: 'AC-SN-0002',
    });
    const shippedTrade = await ensureTrade(prisma, shipped.watch.id, {
      state: 'SHIPPED',
      grossPrice: 15000,
      commission: 1050,
      netPayout: 13950,
      sellerId: seller.id,
      buyerId: buyer.id,
      trackingNumber: 'TRK-9988-2211',
      shippedAt: new Date(Date.now() - 2 * DAY),
      disputeDeadline: new Date(Date.now() + 5 * DAY),
      idempotencyKey: 'seed:shipped:AC-REF-2001',
    });
    await ensureAuthReport(prisma, shippedTrade.id, authenticator.id);

    const released = await ensureWatch(prisma, seller.id, {
      referenceNumber: 'AC-REF-3001',
      brand: 'Patek Philippe',
      model: 'Nautilus 5711/1A',
      askingPrice: 27500,
      condition: 'Like new',
      photos: ['https://example.com/photos/patek-nautilus-3001.jpg'],
      serialNumber: 'AC-SN-0003',
    });
    const releasedTrade = await ensureTrade(prisma, released.watch.id, {
      state: 'RELEASED',
      grossPrice: 27500,
      commission: 1925,
      netPayout: 25575,
      sellerId: seller.id,
      buyerId: buyer.id,
      trackingNumber: 'TRK-7755-3300',
      shippedAt: new Date(Date.now() - 20 * DAY),
      deliveredAt: new Date(Date.now() - 12 * DAY),
      releasedAt: new Date(Date.now() - 5 * DAY),
      disputeDeadline: new Date(Date.now() - 5 * DAY),
      idempotencyKey: 'seed:released:AC-REF-3001',
    });
    await ensureAuthReport(prisma, releasedTrade.id, authenticator.id);
    await seedPassportEntries(
      passportService,
      released.passport.id,
      buyer.id,
      authenticator.id,
    );

    const chain = await passportService.getBySerial(
      released.passport.serialNumber,
    );

    console.log(
      'Seeded users: seller@allchrono.dev, buyer@allchrono.dev, authenticator@allchrono.dev',
    );
    console.log(
      'Seeded watches:',
      `${draft.watch.referenceNumber} (DRAFT),`,
      `${shipped.watch.referenceNumber} (SHIPPED trade),`,
      `${released.watch.referenceNumber} (RELEASED trade)`,
    );
    console.log(
      `Passport ${released.passport.serialNumber}:`,
      `verified=${chain.verified},`,
      `currentOwner=${chain.currentOwnerId},`,
      `entries=${chain.entries.length}`,
    );
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
}

main();
