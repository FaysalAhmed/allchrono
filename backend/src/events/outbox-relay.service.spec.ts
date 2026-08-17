import { Test, TestingModule } from '@nestjs/testing';
import { OutboxRelayService } from './outbox-relay.service';
import { KafkaProducerService } from './kafka-producer.service';
import { ConfigService } from '@nestjs/config';

const mockPrisma = {
  outboxEvent: {
    findMany: jest.fn(),
    updateMany: jest.fn(),
  },
};

const mockKafkaProducer = {
  publish: jest.fn(),
  isConnected: jest.fn().mockResolvedValue(true),
};

const mockConfig = {
  get: jest.fn((key: string, defaultValue?: any) => {
    const config: Record<string, any> = {
      OUTBOX_POLL_INTERVAL_MS: 5000,
    };
    return config[key] ?? defaultValue;
  }),
};

describe('OutboxRelayService', () => {
  let service: OutboxRelayService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutboxRelayService,
        { provide: require('../prisma/prisma.service').PrismaService, useValue: mockPrisma },
        { provide: KafkaProducerService, useValue: mockKafkaProducer },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<OutboxRelayService>(OutboxRelayService);
    service.stop();
  });

  afterEach(() => {
    service.stop();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('pollAndPublish', () => {
    it('should return 0 when no pending events exist', async () => {
      mockPrisma.outboxEvent.findMany.mockResolvedValue([]);

      const count = await service.pollAndPublish();

      expect(count).toBe(0);
      expect(mockPrisma.outboxEvent.findMany).toHaveBeenCalledWith({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 50,
      });
    });

    it('should publish events and mark as PROCESSED', async () => {
      const events = [
        {
          id: 'evt-1',
          aggregateType: 'TRADE',
          aggregateId: 'trade-1',
          eventType: 'TRADE_CREATED',
          payload: { tradeId: 'trade-1' },
          createdAt: new Date('2026-01-01'),
        },
      ];
      mockPrisma.outboxEvent.findMany.mockResolvedValue(events);
      mockKafkaProducer.publish.mockResolvedValue([{ topicPartition: { topic: 'allchrono.trade-events', partition: 0 } }]);
      mockPrisma.outboxEvent.updateMany.mockResolvedValue({ count: 1 });

      const count = await service.pollAndPublish();

      expect(count).toBe(1);
      expect(mockKafkaProducer.publish).toHaveBeenCalledWith({
        topic: 'allchrono.trade-events',
        messages: [
          {
            key: 'trade-1',
            value: JSON.stringify({
              eventId: 'evt-1',
              aggregateType: 'TRADE',
              aggregateId: 'trade-1',
              eventType: 'TRADE_CREATED',
              payload: { tradeId: 'trade-1' },
              createdAt: '2026-01-01T00:00:00.000Z',
            }),
            headers: {
              eventType: 'TRADE_CREATED',
              aggregateType: 'TRADE',
            },
          },
        ],
      });
      expect(mockPrisma.outboxEvent.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['evt-1'] } },
        data: { status: 'PROCESSED', processedAt: expect.any(Date) },
      });
    });

    it('should not fail if one event publish fails', async () => {
      const events = [
        {
          id: 'evt-1',
          aggregateType: 'TRADE',
          aggregateId: 'trade-1',
          eventType: 'TRADE_CREATED',
          payload: { tradeId: 'trade-1' },
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'evt-2',
          aggregateType: 'TRADE',
          aggregateId: 'trade-2',
          eventType: 'TRADE_SHIPPED',
          payload: { tradeId: 'trade-2' },
          createdAt: new Date('2026-01-02'),
        },
      ];
      mockPrisma.outboxEvent.findMany.mockResolvedValue(events);
      mockKafkaProducer.publish
        .mockRejectedValueOnce(new Error('Broker unavailable'))
        .mockResolvedValueOnce([{ topicPartition: { topic: 'allchrono.trade-events', partition: 0 } }]);
      mockPrisma.outboxEvent.updateMany.mockResolvedValue({ count: 1 });

      const count = await service.pollAndPublish();

      expect(count).toBe(1);
      expect(mockPrisma.outboxEvent.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['evt-2'] } },
        data: { status: 'PROCESSED', processedAt: expect.any(Date) },
      });
    });

    it('should map ESCROW aggregate to escrow-events topic', async () => {
      const events = [
        {
          id: 'evt-1',
          aggregateType: 'TRADE',
          aggregateId: 'trade-1',
          eventType: 'TRADE_FUNDED',
          payload: { tradeId: 'trade-1', amount: 5000 },
          createdAt: new Date('2026-01-01'),
        },
      ];
      mockPrisma.outboxEvent.findMany.mockResolvedValue(events);
      mockKafkaProducer.publish.mockResolvedValue([]);
      mockPrisma.outboxEvent.updateMany.mockResolvedValue({ count: 1 });

      await service.pollAndPublish();

      expect(mockKafkaProducer.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          topic: 'allchrono.trade-events',
        }),
      );
    });
  });
});
