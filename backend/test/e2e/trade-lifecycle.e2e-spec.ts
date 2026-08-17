import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../src/prisma/prisma.service';
import { TradingService } from '../../src/trading/trading.service';

jest.setTimeout(30000);

describe('Trade lifecycle (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sellerToken: string;
  let buyerToken: string;
  let authenticatorToken: string;
  let adminToken: string;
  let sellerId: string;
  let buyerId: string;
  let authenticatorId: string;
  let watchId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    const jwtService = moduleRef.get(JwtService);

    const leftoverTrades = await prisma.trade.findMany({
      where: { watch: { referenceNumber: 'E2E-REF-001' } },
      select: { id: true },
    });
    const leftoverTradeIds = leftoverTrades.map((trade) => trade.id);
    if (leftoverTradeIds.length > 0) {
      await prisma.idempotencyKey.deleteMany({
        where: { tradeId: { in: leftoverTradeIds } },
      });
      await prisma.sellerPayout.deleteMany({
        where: { tradeId: { in: leftoverTradeIds } },
      });
      await prisma.buyerRefund.deleteMany({
        where: { tradeId: { in: leftoverTradeIds } },
      });
      await prisma.trade.deleteMany({
        where: { id: { in: leftoverTradeIds } },
      });
    }
    await prisma.watch.deleteMany({
      where: { referenceNumber: 'E2E-REF-001' },
    });
    await prisma.passport.deleteMany({
      where: { serialNumber: 'E2E-SN-001' },
    });
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            'seller-e2e@test.com',
            'buyer-e2e@test.com',
            'auth-e2e@test.com',
          ],
        },
      },
    });

    const seller = await prisma.user.create({
      data: {
        email: 'seller-e2e@test.com',
        passwordHash: 'e2e-password-hash',
        firstName: 'Seller',
        lastName: 'Test',
        roles: ['SELLER'],
      },
    });
    sellerId = seller.id;

    const buyer = await prisma.user.create({
      data: {
        email: 'buyer-e2e@test.com',
        passwordHash: 'e2e-password-hash',
        firstName: 'Buyer',
        lastName: 'Test',
        roles: ['BUYER'],
      },
    });
    buyerId = buyer.id;

    const authenticator = await prisma.user.create({
      data: {
        email: 'auth-e2e@test.com',
        passwordHash: 'e2e-password-hash',
        firstName: 'Auth',
        lastName: 'Test',
        roles: ['AUTHENTICATOR'],
      },
    });
    authenticatorId = authenticator.id;

    const sign = (sub: string, roles: string[]) =>
      jwtService.sign({ sub, roles });

    sellerToken = sign(sellerId, ['SELLER']);
    buyerToken = sign(buyerId, ['BUYER']);
    authenticatorToken = sign(authenticatorId, ['AUTHENTICATOR']);
    adminToken = sign(authenticatorId, ['ADMIN']);

    const passport = await prisma.passport.create({
      data: { serialNumber: 'E2E-SN-001' },
    });

    const watch = await prisma.watch.create({
      data: {
        referenceNumber: 'E2E-REF-001',
        brand: 'Rolex',
        model: 'Submariner',
        askingPrice: 10000,
        condition: 'MINT',
        photos: ['https://example.com/rolex.jpg'],
        serialNumber: 'E2E-SN-001',
        sellerId,
        passportId: passport.id,
      },
    });
    watchId = watch.id;
  });

  afterAll(async () => {
    const trades = await prisma.trade.findMany({
      where: { watchId },
      select: { id: true },
    });
    const tradeIds = trades.map((trade) => trade.id);
    if (tradeIds.length > 0) {
      await prisma.idempotencyKey.deleteMany({
        where: { tradeId: { in: tradeIds } },
      });
      await prisma.sellerPayout.deleteMany({
        where: { tradeId: { in: tradeIds } },
      });
      await prisma.buyerRefund.deleteMany({
        where: { tradeId: { in: tradeIds } },
      });
      await prisma.trade.deleteMany({ where: { id: { in: tradeIds } } });
    }
    await prisma.watch.delete({ where: { id: watchId } });
    await prisma.passport
      .delete({
        where: {
          id:
            (await prisma.watch.findUnique({ where: { id: watchId } }))
              ?.passportId || '',
        },
      })
      .catch(() => {});
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            'seller-e2e@test.com',
            'buyer-e2e@test.com',
            'auth-e2e@test.com',
          ],
        },
      },
    });
    await app.close();
  });

  it('POST /trades creates a DRAFT trade against an available watch', async () => {
    const res = await request(app.getHttpServer())
      .post('/trades')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ watchId })
      .expect(201);

    expect(res.body).toMatchObject({
      state: 'DRAFT',
      watch: { id: watchId },
      seller: { id: sellerId },
      buyer: { id: buyerId },
      grossPrice: 10000,
      projection: 'BUYER',
    });
    // The buyer projection must not expose the seller's commission/payout.
    expect(res.body.commission).toBeUndefined();
    expect(res.body.netPayout).toBeUndefined();

    const tradeId = res.body.id;
    (global as any).__tradeId = tradeId;
  });

  it('POST /trades/:id/submit-for-auth moves to PENDING_AUTH', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/submit-for-auth`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(201);

    expect(res.body.state).toBe('PENDING_AUTH');
  });

  it('POST /trades/:id/authentication-verdict PASS moves to AUTH_PASSED', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/authentication-verdict`)
      .set('Authorization', `Bearer ${authenticatorToken}`)
      .send({ verdict: 'PASS', notes: 'Looks good', photoHashes: [] })
      .expect(201);

    expect(res.body.state).toBe('AUTH_PASSED');
    expect(res.body.authReport).toBeDefined();
    expect(res.body.authReport.verdict).toBe('PASS');
  });

  it('POST /trades/:id/fund-escrow moves to ESCROW_FUNDED', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/fund-escrow`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('idempotency-key', 'key-1')
      .send({ amount: 10000 })
      .expect(201);

    expect(res.body.state).toBe('ESCROW_FUNDED');
    expect(res.body.buyerFundedAmount).toBe(10000);
    expect(res.body.shipmentSlaDeadline).toBeUndefined();
  });

  it('POST /trades/:id/fund-escrow is idempotent on same key + body', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/fund-escrow`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('idempotency-key', 'key-1')
      .send({ amount: 10000 })
      .expect(200);

    expect(res.body.state).toBe('ESCROW_FUNDED');
  });

  it('POST /trades/:id/fund-escrow returns 409 on same key + different body', async () => {
    const tradeId = (global as any).__tradeId;
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/fund-escrow`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('idempotency-key', 'key-1')
      .send({ amount: 9999 })
      .expect(409);
  });

  it('POST /trades/:id/mark-shipped moves to SHIPPED', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/mark-shipped`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ trackingNumber: 'TRK-12345' })
      .expect(201);

    expect(res.body.state).toBe('SHIPPED');
    expect(res.body.trackingNumber).toBe('TRK-12345');
    expect(res.body.shippedAt).toBeDefined();
  });

  it('POST /trades/:id/mark-delivered moves to DELIVERED', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/mark-delivered`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    expect(res.body.state).toBe('DELIVERED');
    expect(res.body.deliveredAt).toBeDefined();
    expect(res.body.disputeDeadline).toBeUndefined();
  });

  it('POST /trades/:id/release moves to RELEASED', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/release`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .expect(201);

    expect(res.body.state).toBe('RELEASED');
    expect(res.body.releasedAt).toBeDefined();
  });

  it('GET /trades/:id returns seller projection with net payout and commission', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .get(`/trades/${tradeId}`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(200);

    expect(res.body.projection).toBe('SELLER');
    expect(res.body.netPayout).toBe(9300);
    expect(res.body.commission).toBe(700);
    expect(res.body.shipmentSlaDeadline).toBeDefined();
    expect(res.body.buyerFundedAmount).toBeUndefined();
  });

  it('GET /trades/:id returns buyer projection with funded amount and dispute deadline', async () => {
    const tradeId = (global as any).__tradeId;
    const res = await request(app.getHttpServer())
      .get(`/trades/${tradeId}`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .expect(200);

    expect(res.body.projection).toBe('BUYER');
    expect(res.body.buyerFundedAmount).toBe(10000);
    expect(res.body.disputeDeadline).toBeDefined();
    expect(res.body.netPayout).toBeUndefined();
    expect(res.body.commission).toBeUndefined();
  });

  it('POST /trades/:id/authentication-verdict FAIL moves to AUTH_FAILED', async () => {
    const created = await request(app.getHttpServer())
      .post('/trades')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ watchId })
      .expect(201);
    const tradeId = created.body.id;

    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/submit-for-auth`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(201);

    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/authentication-verdict`)
      .set('Authorization', `Bearer ${authenticatorToken}`)
      .send({ verdict: 'FAIL', notes: 'Movement cannot be verified' })
      .expect(201);

    expect(res.body.state).toBe('AUTH_FAILED');
    expect(res.body.authReport).toBeDefined();
    expect(res.body.authReport.verdict).toBe('FAIL');
  });

  it('expires an AUTH_PASSED trade into EXPIRED', async () => {
    const created = await request(app.getHttpServer())
      .post('/trades')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ watchId })
      .expect(201);
    const tradeId = created.body.id;

    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/submit-for-auth`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/authentication-verdict`)
      .set('Authorization', `Bearer ${authenticatorToken}`)
      .send({ verdict: 'PASS', notes: 'Genuine' })
      .expect(201);

    // EXPIRED has no public HTTP endpoint (it is driven by the internal
    // expiry job), so drive the application service directly and verify the
    // resulting state through the public read API.
    const tradingService = app.get(TradingService);
    await tradingService.expire(tradeId);

    const res = await request(app.getHttpServer())
      .get(`/trades/${tradeId}`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .expect(200);

    expect(res.body.state).toBe('EXPIRED');
  });

  it('POST /trades/:id/refund-pre-ship moves ESCROW_FUNDED to REFUNDED_PRE_SHIP', async () => {
    const created = await request(app.getHttpServer())
      .post('/trades')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ watchId })
      .expect(201);
    const tradeId = created.body.id;

    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/submit-for-auth`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/authentication-verdict`)
      .set('Authorization', `Bearer ${authenticatorToken}`)
      .send({ verdict: 'PASS', notes: 'Genuine' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/fund-escrow`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('idempotency-key', 'key-refund-pre-ship')
      .send({ amount: 10000 })
      .expect(201);

    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/refund-pre-ship`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .expect(201);

    expect(res.body.state).toBe('REFUNDED_PRE_SHIP');

    const refund = await prisma.buyerRefund.findFirst({
      where: { tradeId },
    });
    expect(refund).not.toBeNull();
    expect(Number(refund!.amount)).toBe(10000);
  });

  it('POST /trades/:id/refund-post-delivery moves DISPUTED to REFUNDED_POST_DELIVERY', async () => {
    const created = await request(app.getHttpServer())
      .post('/trades')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ watchId })
      .expect(201);
    const tradeId = created.body.id;

    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/submit-for-auth`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/authentication-verdict`)
      .set('Authorization', `Bearer ${authenticatorToken}`)
      .send({ verdict: 'PASS', notes: 'Genuine' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/fund-escrow`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('idempotency-key', 'key-refund-post-delivery')
      .send({ amount: 10000 })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/mark-shipped`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ trackingNumber: 'TRK-REFUND-PD' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/mark-delivered`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/trades/${tradeId}/dispute`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ reason: 'Received a fake watch' })
      .expect(201);

    const res = await request(app.getHttpServer())
      .post(`/trades/${tradeId}/refund-post-delivery`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    expect(res.body.state).toBe('REFUNDED_POST_DELIVERY');

    const refund = await prisma.buyerRefund.findFirst({
      where: { tradeId },
    });
    expect(refund).not.toBeNull();
    expect(Number(refund!.amount)).toBe(10000);
  });

  it('POST /trades/:id/dispute moves to DISPUTED', async () => {
    const trade = await prisma.trade.create({
      data: {
        watchId,
        sellerId,
        buyerId,
        state: 'DELIVERED',
        grossPrice: 10000,
        commission: 700,
        netPayout: 9300,
        buyerFundedAmount: 10000,
        disputeDeadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });

    const res = await request(app.getHttpServer())
      .post(`/trades/${trade.id}/dispute`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ reason: 'Watch arrived damaged' })
      .expect(201);

    expect(res.body.state).toBe('DISPUTED');
    expect(res.body.disputeReason).toBe('Watch arrived damaged');

    await prisma.trade.delete({ where: { id: trade.id } });
  });

  it('rejects invalid state transitions with 409', async () => {
    const trade = await prisma.trade.create({
      data: {
        watchId,
        sellerId,
        buyerId,
        state: 'DRAFT',
        grossPrice: 10000,
        commission: 700,
        netPayout: 9300,
      },
    });

    await request(app.getHttpServer())
      .post(`/trades/${trade.id}/fund-escrow`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('idempotency-key', 'key-invalid')
      .send({ amount: 10000 })
      .expect(409);

    await prisma.trade.delete({ where: { id: trade.id } });
  });

  it('prevents creating a trade on a watch with an active trade', async () => {
    const trade = await prisma.trade.create({
      data: {
        watchId,
        sellerId,
        buyerId,
        state: 'PENDING_AUTH',
        grossPrice: 10000,
        commission: 700,
        netPayout: 9300,
      },
    });

    await request(app.getHttpServer())
      .post('/trades')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ watchId })
      .expect(409);

    await prisma.trade.delete({ where: { id: trade.id } });
  });
});
