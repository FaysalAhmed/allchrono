import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';

jest.setTimeout(30000);

describe('Dealer directory (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sellerId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);

    const seller = await prisma.user.upsert({
      where: { email: 'dealer-e2e@test.com' },
      update: {},
      create: {
        email: 'dealer-e2e@test.com',
        passwordHash: 'e2e-hash',
        firstName: 'Dealer',
        lastName: 'Test',
        roles: ['SELLER'],
        location: 'Geneva',
        bio: 'Test dealer bio',
      },
    });
    sellerId = seller.id;

    const passport = await prisma.passport.upsert({
      where: { serialNumber: 'E2E-DEALER-SN-001' },
      update: {},
      create: { serialNumber: 'E2E-DEALER-SN-001' },
    });

    const existingWatch = await prisma.watch.findFirst({
      where: { referenceNumber: 'E2E-DEALER-REF-001' },
    });
    if (!existingWatch) {
      await prisma.watch.create({
        data: {
          referenceNumber: 'E2E-DEALER-REF-001',
          brand: 'Rolex',
          model: 'Daytona',
          askingPrice: 25000,
          condition: 'MINT',
          photos: ['https://example.com/daytona.jpg'],
          serialNumber: 'E2E-DEALER-SN-001',
          sellerId,
          passportId: passport.id,
        },
      });
    }
  });

  afterAll(async () => {
    await prisma.watch.deleteMany({
      where: { referenceNumber: 'E2E-DEALER-REF-001' },
    });
    await prisma.passport.deleteMany({
      where: { serialNumber: 'E2E-DEALER-SN-001' },
    });
    await prisma.user.deleteMany({
      where: { email: 'dealer-e2e@test.com' },
    });
    await app.close();
  });

  describe('GET /dealers', () => {
    it('returns a paginated list of sellers', async () => {
      const res = await request(app.getHttpServer())
        .get('/dealers')
        .expect(200);

      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('meta');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.meta).toHaveProperty('total');
    });

    it('filters by location', async () => {
      const res = await request(app.getHttpServer())
        .get('/dealers?location=Geneva')
        .expect(200);

      const found = res.body.data.some(
        (d: { id: string }) => d.id === sellerId,
      );
      expect(found).toBe(true);
    });

    it('returns 400 for invalid query params', async () => {
      await request(app.getHttpServer())
        .get('/dealers?page=abc')
        .expect(400);
    });
  });

  describe('GET /dealers/:id', () => {
    it('returns full dealer profile with watches and stats', async () => {
      const res = await request(app.getHttpServer())
        .get(`/dealers/${sellerId}`)
        .expect(200);

      expect(res.body.id).toBe(sellerId);
      expect(res.body.firstName).toBe('Dealer');
      expect(res.body.location).toBe('Geneva');
      expect(res.body.bio).toBe('Test dealer bio');
      expect(res.body.watchCount).toBeGreaterThanOrEqual(1);
      expect(res.body.watches).toBeDefined();
      expect(res.body.stats).toBeDefined();
    });

    it('returns 404 for unknown dealer', async () => {
      await request(app.getHttpServer())
        .get('/dealers/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });
  });
});
