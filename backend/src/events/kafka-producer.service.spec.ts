import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from './kafka-producer.service';

const mockKafkaConnect = jest.fn().mockResolvedValue(undefined);
const mockKafkaDisconnect = jest.fn().mockResolvedValue(undefined);
const mockProducerConnect = jest.fn().mockResolvedValue(undefined);
const mockProducerDisconnect = jest.fn().mockResolvedValue(undefined);
const mockProducerSend = jest.fn().mockResolvedValue([]);

jest.mock('kafkajs', () => {
  return {
    Kafka: jest.fn().mockImplementation(() => ({
      producer: jest.fn().mockReturnValue({
        connect: mockProducerConnect,
        disconnect: mockProducerDisconnect,
        send: mockProducerSend,
      }),
    })),
  };
});

const mockConfig = {
  get: jest.fn((key: string, defaultValue?: any) => {
    const config: Record<string, any> = {
      KAFKA_BROKERS: 'localhost:9092',
      KAFKA_CLIENT_ID: 'test-client',
    };
    return config[key] ?? defaultValue;
  }),
};

describe('KafkaProducerService', () => {
  let service: KafkaProducerService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KafkaProducerService,
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<KafkaProducerService>(KafkaProducerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should connect to Kafka on init', async () => {
      await service.onModuleInit();
      expect(mockProducerConnect).toHaveBeenCalled();
      expect(await service.isConnected()).toBe(true);
    });
  });

  describe('publish', () => {
    it('should publish a record to Kafka', async () => {
      await service.onModuleInit();
      mockProducerSend.mockResolvedValue([{ topicPartition: { topic: 'test', partition: 0 } }]);

      const result = await service.publish({
        topic: 'test-topic',
        messages: [{ key: 'k1', value: 'v1' }],
      });

      expect(mockProducerSend).toHaveBeenCalledWith({
        topic: 'test-topic',
        messages: [{ key: 'k1', value: 'v1' }],
      });
      expect(result).toEqual([{ topicPartition: { topic: 'test', partition: 0 } }]);
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect on destroy', async () => {
      await service.onModuleInit();
      await service.onModuleDestroy();
      expect(mockProducerDisconnect).toHaveBeenCalled();
    });

    it('should not fail if not connected', async () => {
      await service.onModuleDestroy();
      expect(mockProducerDisconnect).not.toHaveBeenCalled();
    });
  });
});
