import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, ProducerRecord, RecordMetadata } from 'kafkajs';

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private kafka: Kafka;
  private producer: Producer;
  private connected = false;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const brokers = this.config.get<string>('KAFKA_BROKERS', 'localhost:9092');
    const clientId = this.config.get<string>('KAFKA_CLIENT_ID', 'allchrono-backend');

    this.kafka = new Kafka({
      clientId,
      brokers: brokers.split(','),
      retry: { initialRetryTime: 1000, retries: 5 },
    });

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
      idempotent: true,
      transactionalId: `allchrono-backend-${Date.now()}`,
    });

    try {
      await this.producer.connect();
      this.connected = true;
      this.logger.log('Kafka producer connected');
    } catch (err) {
      this.logger.warn(
        `Kafka producer failed to connect (will retry on publish): ${(err as Error).message}`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.connected) {
      try {
        await this.producer.disconnect();
        this.logger.log('Kafka producer disconnected');
      } catch (err) {
        this.logger.warn(`Kafka producer disconnect error: ${(err as Error).message}`);
      }
    }
  }

  async publish(record: ProducerRecord): Promise<RecordMetadata[]> {
    if (!this.connected) {
      await this.reconnect();
    }

    return this.producer.send(record);
  }

  async isConnected(): Promise<boolean> {
    return this.connected;
  }

  private async reconnect() {
    try {
      await this.producer.connect();
      this.connected = true;
      this.logger.log('Kafka producer reconnected');
    } catch (err) {
      this.logger.error(`Kafka reconnect failed: ${(err as Error).message}`);
      throw err;
    }
  }
}
