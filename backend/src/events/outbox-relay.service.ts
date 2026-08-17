import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaProducerService } from './kafka-producer.service';
import { topicForAggregate } from './domain-event.types';

@Injectable()
export class OutboxRelayService implements OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelayService.name);
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaProducer: KafkaProducerService,
    private readonly config: ConfigService,
  ) {
    const pollMs = this.config.get<number>('OUTBOX_POLL_INTERVAL_MS', 2000);
    this.start(pollMs);
  }

  onModuleDestroy() {
    this.stop();
  }

  private start(pollMs: number) {
    this.intervalHandle = setInterval(() => {
      this.pollAndPublish().catch((err) => {
        this.logger.error(`Outbox relay error: ${(err as Error).message}`);
      });
    }, pollMs);
    this.logger.log(`Outbox relay started (poll interval: ${pollMs}ms)`);
  }

  stop() {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
      this.logger.log('Outbox relay stopped');
    }
  }

  async pollAndPublish(): Promise<number> {
    if (this.running) return 0;
    this.running = true;

    try {
      const events = await this.prisma.outboxEvent.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 50,
      });

      if (events.length === 0) return 0;

      const publishedIds: string[] = [];

      for (const event of events) {
        try {
          const topic = topicForAggregate(event.aggregateType as any);
          await this.kafkaProducer.publish({
            topic,
            messages: [
              {
                key: event.aggregateId,
                value: JSON.stringify({
                  eventId: event.id,
                  aggregateType: event.aggregateType,
                  aggregateId: event.aggregateId,
                  eventType: event.eventType,
                  payload: event.payload,
                  createdAt: event.createdAt.toISOString(),
                }),
                headers: {
                  eventType: event.eventType,
                  aggregateType: event.aggregateType,
                },
              },
            ],
          });
          publishedIds.push(event.id);
        } catch (err) {
          this.logger.warn(
            `Failed to publish outbox event ${event.id}: ${(err as Error).message}`,
          );
        }
      }

      if (publishedIds.length > 0) {
        await this.prisma.outboxEvent.updateMany({
          where: { id: { in: publishedIds } },
          data: { status: 'PROCESSED', processedAt: new Date() },
        });
        this.logger.debug(`Published ${publishedIds.length} outbox events`);
      }

      return publishedIds.length;
    } finally {
      this.running = false;
    }
  }
}
