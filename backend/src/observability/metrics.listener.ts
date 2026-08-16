import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MetricsService } from './metrics.service';
import {
  TradeStateChangedEvent,
  AuthVerdictRecordedEvent,
} from '../trading/events/trade.events';

/**
 * Translates domain events into Prometheus counters.
 *
 * Instrumenting via the existing event bus (rather than sprinkling metric
 * calls through every service) keeps a single, audit-able place where business
 * activity becomes metrics. See `docs/observability/observability.md`.
 */
@Injectable()
export class MetricsListener {
  constructor(private readonly metrics: MetricsService) {}

  @OnEvent('trade.created')
  handleTradeCreated() {
    this.metrics.tradesCreatedTotal.inc();
  }

  @OnEvent('trade.state.changed')
  handleTradeStateChanged(event: TradeStateChangedEvent) {
    this.metrics.tradeStateTransitionsTotal.inc({
      from: event.fromState,
      to: event.toState,
    });
  }

  @OnEvent('auth.verdict.recorded')
  handleAuthVerdictRecorded(event: AuthVerdictRecordedEvent) {
    this.metrics.authVerdictsTotal.inc({ verdict: event.verdict });
  }

  @OnEvent('trade.funded')
  handleTradeFunded() {
    this.metrics.escrowFundedTotal.inc();
  }

  @OnEvent('escrow.replayed')
  handleEscrowReplayed() {
    this.metrics.escrowReplayedTotal.inc();
  }

  @OnEvent('escrow.conflict')
  handleEscrowConflict() {
    this.metrics.escrowConflictsTotal.inc();
  }

  @OnEvent('passport.verification')
  handlePassportVerification(payload: { result: 'verified' | 'tampered' }) {
    this.metrics.passportVerificationsTotal.inc({ result: payload.result });
  }
}
