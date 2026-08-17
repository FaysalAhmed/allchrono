import { Module, Global } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { KafkaProducerService } from './kafka-producer.service';
import { OutboxService } from './outbox.service';
import { OutboxRelayService } from './outbox-relay.service';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [KafkaProducerService, OutboxService, OutboxRelayService],
  exports: [OutboxService],
})
export class EventsModule {}
