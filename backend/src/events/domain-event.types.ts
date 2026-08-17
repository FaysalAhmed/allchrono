export type AggregateType = 'TRADE' | 'ESCROW' | 'WATCH';

export type TradeEventType =
  | 'TRADE_CREATED'
  | 'TRADE_SUBMITTED_FOR_AUTH'
  | 'TRADE_AUTH_PASSED'
  | 'TRADE_AUTH_FAILED'
  | 'TRADE_FUNDED'
  | 'TRADE_SHIPPED'
  | 'TRADE_DELIVERED'
  | 'TRADE_DISPUTED'
  | 'TRADE_CANCELLED'
  | 'TRADE_EXPIRED'
  | 'TRADE_LOST_IN_TRANSIT'
  | 'TRADE_RELEASED'
  | 'TRADE_REFUNDED';

export type EventType = TradeEventType;

export interface DomainEvent {
  aggregateType: AggregateType;
  aggregateId: string;
  eventType: EventType;
  payload: Record<string, unknown>;
}

export const KAFKA_TOPICS = {
  TRADE_EVENTS: 'allchrono.trade-events',
  ESCROW_EVENTS: 'allchrono.escrow-events',
  PASSPORT_EVENTS: 'allchrono.passport-events',
} as const;

export function topicForAggregate(aggregateType: AggregateType): string {
  switch (aggregateType) {
    case 'TRADE':
      return KAFKA_TOPICS.TRADE_EVENTS;
    case 'ESCROW':
      return KAFKA_TOPICS.ESCROW_EVENTS;
    case 'WATCH':
      return KAFKA_TOPICS.PASSPORT_EVENTS;
  }
}
