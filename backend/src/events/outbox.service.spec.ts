import { Test, TestingModule } from '@nestjs/testing';
import { OutboxService } from './outbox.service';
import { DomainEvent } from './domain-event.types';

describe('OutboxService', () => {
  let service: OutboxService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [OutboxService],
    }).compile();

    service = module.get<OutboxService>(OutboxService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createEvent', () => {
    it('should create an outbox event within a transaction client', async () => {
      const mockCreate = jest.fn().mockResolvedValue({ id: 'evt-1' });
      const tx = { outboxEvent: { create: mockCreate } } as any;

      const event: DomainEvent = {
        aggregateType: 'TRADE',
        aggregateId: 'trade-1',
        eventType: 'TRADE_CREATED',
        payload: { tradeId: 'trade-1', sellerId: 'seller-1' },
      };

      await service.createEvent(tx, event);

      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          aggregateType: 'TRADE',
          aggregateId: 'trade-1',
          eventType: 'TRADE_CREATED',
          payload: { tradeId: 'trade-1', sellerId: 'seller-1' },
        },
      });
    });

    it('should handle ESCROW aggregate type', async () => {
      const mockCreate = jest.fn().mockResolvedValue({ id: 'evt-2' });
      const tx = { outboxEvent: { create: mockCreate } } as any;

      const event: DomainEvent = {
        aggregateType: 'ESCROW',
        aggregateId: 'trade-2',
        eventType: 'TRADE_FUNDED',
        payload: { tradeId: 'trade-2', amount: 1000 },
      };

      await service.createEvent(tx, event);

      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          aggregateType: 'ESCROW',
          aggregateId: 'trade-2',
          eventType: 'TRADE_FUNDED',
          payload: { tradeId: 'trade-2', amount: 1000 },
        },
      });
    });
  });
});
