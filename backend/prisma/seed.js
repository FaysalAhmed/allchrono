const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const SEED_PASSWORD = 'password123';
const PASSPORT_SIGNER = 'allchrono-passport-v1';
const GENESIS_PREV_HASH = '0'.repeat(64);

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();
// Passport entries use a fixed epoch instead of `now`. Trade/SLA fields stay
// relative to `now` so demo SLAs look fresh, but ledger timestamps must be
// deterministic: `Date.now()` changes every run, and the old eventId embedded
// that timestamp, so each `npm run seed` appended a new duplicate chain and
// broke chain verification. `SEED_EPOCH` makes the seeded passport chain
// reproducible and idempotent across runs.
const SEED_EPOCH = Date.UTC(2026, 7, 1, 0, 0, 0);

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function sortKeys(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortKeys(value[key]);
        return acc;
      }, {});
  }
  return value;
}

function canonicalJson(entry) {
  return JSON.stringify(sortKeys(entry));
}

function tradeAmounts(grossPrice) {
  const commission = Math.round(grossPrice * 0.07 * 100) / 100;
  return {
    grossPrice,
    commission,
    netPayout: Math.round((grossPrice - commission) * 100) / 100,
  };
}

const SEED_USERS = [
  {
    email: 'seller@allchrono.dev',
    firstName: 'Amara',
    lastName: 'Okafor',
    roles: ['SELLER'],
  },
  {
    email: 'buyer@allchrono.dev',
    firstName: 'Jonas',
    lastName: 'Lindqvist',
    roles: ['BUYER'],
  },
  {
    email: 'authenticator@allchrono.dev',
    firstName: 'Mina',
    lastName: 'Haddad',
    roles: ['AUTHENTICATOR'],
  },
  {
    email: 'admin@allchrono.dev',
    firstName: 'Theo',
    lastName: 'Moreau',
    roles: ['ADMIN'],
  },
];

const SEED_WATCHES = [
  {
    referenceNumber: 'REF-1044',
    brand: 'Rolex',
    model: 'Submariner Date',
    serialNumber: 'M882310',
    askingPrice: 12500,
    condition: 'Excellent',
    photos: ['https://images.allchrono.dev/rolex-submariner-1044.jpg'],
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
    trade: {
      state: 'DRAFT',
      trackingNumber: null,
      shippedAt: null,
      deliveredAt: null,
      releasedAt: null,
      disputeDeadline: null,
      disputeReason: null,
    },
    authReport: null,
    passportEntries: [
      {
        type: 'CREATED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 30 * DAY_MS),
        payload: {
          brand: 'Rolex',
          model: 'Submariner Date',
          serialNumber: 'M882310',
        },
      },
    ],
  },
  {
    referenceNumber: 'REF-2091',
    brand: 'Omega',
    model: 'Speedmaster Moonwatch',
    serialNumber: 'S890209',
    askingPrice: 8200,
    condition: 'Very good',
    photos: ['https://images.allchrono.dev/omega-speedmaster-2091.jpg'],
    yearOfProduction: 2019,
    caseMaterial: 'Stainless steel',
    braceletMaterial: 'Stainless steel',
    caseDiameter: '42 mm',
    boxAndPapers: true,
    movement: 'Manual winding',
    caliber: '1861',
    powerReserve: '48 hours',
    bezel: 'Black anodised aluminium',
    waterResistance: '50 m',
    dialColor: 'Black',
    trade: {
      state: 'SHIPPED',
      buyerFundedAmount: 8200,
      trackingNumber: 'TRK-8841-2209',
      shippedAt: new Date(now - 2 * DAY_MS),
      shipmentSlaDeadline: new Date(now + 1 * DAY_MS),
      deliveredAt: null,
      releasedAt: null,
      disputeDeadline: new Date(now + 5 * DAY_MS),
      disputeReason: null,
    },
    authReport: {
      verdict: 'PASS',
      notes: 'Movement, case, and dial confirmed authentic.',
      photoHashes: ['a3f0c9b1e5d8472a8b6f'],
    },
    passportEntries: [
      {
        type: 'CREATED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 20 * DAY_MS),
        payload: {
          brand: 'Omega',
          model: 'Speedmaster Moonwatch',
          serialNumber: 'S890209',
        },
      },
      {
        type: 'AUTHENTICATED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 5 * DAY_MS),
        payload: {
          verdict: 'PASS',
          examiner: 'authenticator@allchrono.dev',
          authenticatedAt: new Date(SEED_EPOCH - 5 * DAY_MS).toISOString(),
        },
      },
      {
        type: 'SERVICED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 4 * DAY_MS),
        payload: {
          service: 'Complete service',
          result: 'PASS',
          servicedAt: new Date(SEED_EPOCH - 4 * DAY_MS).toISOString(),
        },
      },
    ],
  },
  {
    referenceNumber: 'REF-3320',
    brand: 'Patek Philippe',
    model: 'Nautilus 5711/1A',
    serialNumber: 'P661009',
    askingPrice: 34000,
    condition: 'Like new',
    photos: ['https://images.allchrono.dev/patek-nautilus-3320.jpg'],
    yearOfProduction: 2020,
    caseMaterial: 'Stainless steel',
    braceletMaterial: 'Stainless steel',
    caseDiameter: '40 mm',
    boxAndPapers: true,
    movement: 'Automatic',
    caliber: '26-330 S C',
    powerReserve: '45 hours',
    bezel: 'Polished stainless steel',
    waterResistance: '120 m',
    dialColor: 'Blue',
    trade: {
      state: 'RELEASED',
      buyerFundedAmount: 34000,
      trackingNumber: 'TRK-5510-8834',
      shippedAt: new Date(now - 20 * DAY_MS),
      shipmentSlaDeadline: new Date(now - 18 * DAY_MS),
      deliveredAt: new Date(now - 14 * DAY_MS),
      releasedAt: new Date(now - 10 * DAY_MS),
      disputeDeadline: new Date(now - 9 * DAY_MS),
      disputeReason: null,
    },
    authReport: {
      verdict: 'PASS',
      notes: 'Full authenticity verification completed.',
      photoHashes: ['c81e7d2a9b04f65c3e12', '9d4a71c0b83e2f6a5d90'],
    },
    passportEntries: [
      {
        type: 'CREATED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 40 * DAY_MS),
        payload: {
          brand: 'Patek Philippe',
          model: 'Nautilus 5711/1A',
          serialNumber: 'P661009',
        },
      },
      {
        type: 'AUTHENTICATED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 25 * DAY_MS),
        payload: {
          verdict: 'PASS',
          examiner: 'authenticator@allchrono.dev',
          authenticatedAt: new Date(SEED_EPOCH - 25 * DAY_MS).toISOString(),
        },
      },
      {
        type: 'SERVICED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 22 * DAY_MS),
        payload: {
          service: 'Full service',
          result: 'PASS',
          servicedAt: new Date(SEED_EPOCH - 22 * DAY_MS).toISOString(),
        },
      },
      {
        type: 'RE_AUTHENTICATED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 18 * DAY_MS),
        payload: {
          verdict: 'PASS',
          examiner: 'authenticator@allchrono.dev',
          reauthenticatedAt: new Date(SEED_EPOCH - 18 * DAY_MS).toISOString(),
        },
      },
      {
        type: 'TRANSFERRED',
        signer: PASSPORT_SIGNER,
        createdAt: new Date(SEED_EPOCH - 10 * DAY_MS),
        payload: {
          from: 'seller@allchrono.dev',
          to: 'buyer@allchrono.dev',
          tradeReleased: true,
          transferredAt: new Date(SEED_EPOCH - 10 * DAY_MS).toISOString(),
        },
      },
    ],
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  await prisma.$transaction(async (tx) => {
    const users = {};
    for (const user of SEED_USERS) {
      users[user.email] = await tx.user.upsert({
        where: { email: user.email },
        update: {
          firstName: user.firstName,
          lastName: user.lastName,
          roles: user.roles,
          kycStatus: 'VERIFIED',
          passwordHash,
        },
        create: {
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          roles: user.roles,
          kycStatus: 'VERIFIED',
          passwordHash,
        },
      });
    }

    const seller = users['seller@allchrono.dev'];
    const buyer = users['buyer@allchrono.dev'];
    const authenticator = users['authenticator@allchrono.dev'];

    for (const spec of SEED_WATCHES) {
      const passport = await tx.passport.upsert({
        where: { serialNumber: spec.serialNumber },
        update: {},
        create: { serialNumber: spec.serialNumber },
      });

      const watch = await tx.watch.upsert({
        where: { referenceNumber: spec.referenceNumber },
        update: {
          brand: spec.brand,
          model: spec.model,
          askingPrice: spec.askingPrice,
          condition: spec.condition,
          photos: spec.photos,
          serialNumber: spec.serialNumber,
          sellerId: seller.id,
          passportId: passport.id,
          yearOfProduction: spec.yearOfProduction,
          caseMaterial: spec.caseMaterial,
          braceletMaterial: spec.braceletMaterial,
          caseDiameter: spec.caseDiameter,
          boxAndPapers: spec.boxAndPapers,
          movement: spec.movement,
          caliber: spec.caliber,
          powerReserve: spec.powerReserve,
          bezel: spec.bezel,
          waterResistance: spec.waterResistance,
          dialColor: spec.dialColor,
        },
        create: {
          referenceNumber: spec.referenceNumber,
          brand: spec.brand,
          model: spec.model,
          askingPrice: spec.askingPrice,
          condition: spec.condition,
          photos: spec.photos,
          serialNumber: spec.serialNumber,
          sellerId: seller.id,
          passportId: passport.id,
          yearOfProduction: spec.yearOfProduction,
          caseMaterial: spec.caseMaterial,
          braceletMaterial: spec.braceletMaterial,
          caseDiameter: spec.caseDiameter,
          boxAndPapers: spec.boxAndPapers,
          movement: spec.movement,
          caliber: spec.caliber,
          powerReserve: spec.powerReserve,
          bezel: spec.bezel,
          waterResistance: spec.waterResistance,
          dialColor: spec.dialColor,
        },
      });

      const amounts = tradeAmounts(spec.askingPrice);
      const tradeData = {
        state: spec.trade.state,
        grossPrice: amounts.grossPrice,
        commission: amounts.commission,
        netPayout: amounts.netPayout,
        buyerFundedAmount: spec.trade.buyerFundedAmount ?? null,
        trackingNumber: spec.trade.trackingNumber,
        disputeReason: spec.trade.disputeReason ?? null,
        shipmentSlaDeadline: spec.trade.shipmentSlaDeadline ?? null,
        disputeDeadline: spec.trade.disputeDeadline ?? null,
        shippedAt: spec.trade.shippedAt ?? null,
        deliveredAt: spec.trade.deliveredAt ?? null,
        releasedAt: spec.trade.releasedAt ?? null,
        watchId: watch.id,
        sellerId: seller.id,
        buyerId: buyer.id,
      };

      const trade = await tx.trade.findFirst({ where: { watchId: watch.id } });
      const savedTrade = trade
        ? await tx.trade.update({ where: { id: trade.id }, data: tradeData })
        : await tx.trade.create({ data: tradeData });

      if (spec.authReport) {
        await tx.authenticationReport.upsert({
          where: { tradeId: savedTrade.id },
          update: {
            verdict: spec.authReport.verdict,
            notes: spec.authReport.notes,
            photoHashes: spec.authReport.photoHashes,
            authenticatorId: authenticator.id,
          },
          create: {
            tradeId: savedTrade.id,
            verdict: spec.authReport.verdict,
            notes: spec.authReport.notes,
            photoHashes: spec.authReport.photoHashes,
            authenticatorId: authenticator.id,
          },
        });
      }

      const existingEntries = await tx.ledgerEntry.findMany({
        where: { passportId: passport.id },
      });
      const existingByEventId = new Map(
        existingEntries.map((entry) => [entry.eventId, entry]),
      );
      const prevHashes = new Set(existingEntries.map((entry) => entry.prevHash));
      const tail = existingEntries.find(
        (entry) => !prevHashes.has(entry.thisHash),
      );
      let prevHash = tail ? tail.thisHash : GENESIS_PREV_HASH;

      for (const entry of spec.passportEntries) {
        const eventId = `seed:${passport.id}:${entry.type}`;
        const existing = existingByEventId.get(eventId);
        if (existing) {
          prevHash = existing.thisHash;
          continue;
        }
        const content = {
          type: entry.type,
          payload: entry.payload,
          signer: entry.signer,
          createdAt: entry.createdAt,
        };
        const thisHash = sha256(canonicalJson(content));
        await tx.ledgerEntry.create({
          data: { ...content, eventId, prevHash, thisHash, passportId: passport.id },
        });
        prevHash = thisHash;
      }
    }
  });
}

main()
  .then(async () => {
    console.log(
      'Seed completed: 1 seller, 1 buyer, 1 authenticator, 1 admin, 3 watches.',
    );
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
