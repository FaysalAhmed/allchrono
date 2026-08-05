const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();

const SEED_PASSWORD = 'hashed-password-not-for-production';
const PASSPORT_SIGNER = 'allchrono-signer';
const GENESIS_PREV_HASH = '0'.repeat(64);

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function sortKeys(value) {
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

function canonicalJson(value) {
  return JSON.stringify(sortKeys(value));
}

function buildLedger(entries) {
  let prevHash = GENESIS_PREV_HASH;
  return entries.map((entry) => {
    const thisHash = sha256(canonicalJson(entry));
    const row = { ...entry, prevHash, thisHash };
    prevHash = thisHash;
    return row;
  });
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
    email: 'seller@allchrono.test',
    firstName: 'Alice',
    lastName: 'Seller',
    roles: ['SELLER'],
  },
  {
    email: 'buyer@allchrono.test',
    firstName: 'Bob',
    lastName: 'Buyer',
    roles: ['BUYER'],
  },
  {
    email: 'auth@allchrono.test',
    firstName: 'Carol',
    lastName: 'Authenticator',
    roles: ['AUTHENTICATOR'],
  },
];

const SEED_WATCHES = [
  {
    referenceNumber: 'REF-ROLEX-0001',
    brand: 'Rolex',
    model: 'Submariner Date 126610LN',
    serialNumber: 'AC-00001',
    askingPrice: 12500,
    condition: 'MINT',
    photos: ['https://images.allchrono.dev/rolex-submariner-0001.jpg'],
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
        payload: {
          brand: 'Rolex',
          model: 'Submariner Date 126610LN',
          serialNumber: 'AC-00001',
        },
      },
    ],
  },
  {
    referenceNumber: 'REF-OMEGA-0002',
    brand: 'Omega',
    model: 'Speedmaster Professional 310.30.42.50.01.002',
    serialNumber: 'AC-00002',
    askingPrice: 7600,
    condition: 'EXCELLENT',
    photos: ['https://images.allchrono.dev/omega-speedmaster-0002.jpg'],
    trade: {
      state: 'SHIPPED',
      buyerFundedAmount: 7600,
      trackingNumber: 'TRK-OMEGA-88231',
      shippedAt: new Date(now - 2 * DAY_MS),
      shipmentSlaDeadline: new Date(now + 2 * DAY_MS),
      deliveredAt: null,
      releasedAt: null,
      disputeDeadline: new Date(now + 14 * DAY_MS),
      disputeReason: null,
    },
    authReport: {
      verdict: 'PASS',
      notes: 'Authenticated against factory records',
      photoHashes: ['sha256:0f3f6b2c'],
    },
    passportEntries: [
      {
        type: 'CREATED',
        signer: PASSPORT_SIGNER,
        payload: {
          brand: 'Omega',
          model: 'Speedmaster Professional 310.30.42.50.01.002',
          serialNumber: 'AC-00002',
        },
      },
      {
        type: 'AUTHENTICATED',
        signer: PASSPORT_SIGNER,
        payload: {
          verdict: 'PASS',
          referenceNumber: 'REF-OMEGA-0002',
        },
      },
    ],
  },
  {
    referenceNumber: 'REF-PATEK-0003',
    brand: 'Patek Philippe',
    model: 'Nautilus 5711/1A-010',
    serialNumber: 'AC-00003',
    askingPrice: 48000,
    condition: 'VERY_GOOD',
    photos: ['https://images.allchrono.dev/patek-nautilus-0003.jpg'],
    trade: {
      state: 'RELEASED',
      buyerFundedAmount: 48000,
      trackingNumber: 'TRK-PATEK-99314',
      shippedAt: new Date(now - 10 * DAY_MS),
      shipmentSlaDeadline: new Date(now - 8 * DAY_MS),
      deliveredAt: new Date(now - 3 * DAY_MS),
      releasedAt: new Date(now - 2 * DAY_MS),
      disputeDeadline: new Date(now + 11 * DAY_MS),
      disputeReason: null,
    },
    authReport: {
      verdict: 'PASS',
      notes: 'Authenticated against factory records',
      photoHashes: ['sha256:0f3f6b2c'],
    },
    passportEntries: [
      {
        type: 'CREATED',
        signer: PASSPORT_SIGNER,
        payload: {
          brand: 'Patek Philippe',
          model: 'Nautilus 5711/1A-010',
          serialNumber: 'AC-00003',
        },
      },
      {
        type: 'AUTHENTICATED',
        signer: PASSPORT_SIGNER,
        payload: {
          verdict: 'PASS',
          referenceNumber: 'REF-PATEK-0003',
        },
      },
      {
        type: 'SERVICED',
        signer: PASSPORT_SIGNER,
        payload: {
          serviceType: 'Full service',
          serviceCenter: 'AllChrono Watch Services',
        },
      },
    ],
  },
];

async function main() {
  await prisma.$transaction(async (tx) => {
    const users = {};
    for (const user of SEED_USERS) {
      users[user.email] = await tx.user.upsert({
        where: { email: user.email },
        update: {
          firstName: user.firstName,
          lastName: user.lastName,
          roles: user.roles,
        },
        create: {
          email: user.email,
          password: SEED_PASSWORD,
          firstName: user.firstName,
          lastName: user.lastName,
          roles: user.roles,
        },
      });
    }

    const seller = users['seller@allchrono.test'];
    const buyer = users['buyer@allchrono.test'];
    const authenticator = users['auth@allchrono.test'];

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

      const existingTrade = await tx.trade.findFirst({
        where: { watchId: watch.id },
      });
      const trade = existingTrade
        ? await tx.trade.update({
            where: { id: existingTrade.id },
            data: tradeData,
          })
        : await tx.trade.create({ data: tradeData });

      if (spec.authReport) {
        await tx.authenticationReport.upsert({
          where: { tradeId: trade.id },
          update: {
            verdict: spec.authReport.verdict,
            notes: spec.authReport.notes,
            photoHashes: spec.authReport.photoHashes,
            authenticatorId: authenticator.id,
          },
          create: {
            tradeId: trade.id,
            verdict: spec.authReport.verdict,
            notes: spec.authReport.notes,
            photoHashes: spec.authReport.photoHashes,
            authenticatorId: authenticator.id,
          },
        });
      }

      const entries = buildLedger(spec.passportEntries);
      const entryCount = await tx.ledgerEntry.count({
        where: { passportId: passport.id },
      });
      if (entryCount === 0) {
        await tx.ledgerEntry.createMany({
          data: entries.map((entry) => ({ ...entry, passportId: passport.id })),
        });
      }
    }
  });
}

main()
  .then(async () => {
    console.log(
      'Seed completed: 1 seller, 1 buyer, 1 authenticator, 3 watches.',
    );
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
