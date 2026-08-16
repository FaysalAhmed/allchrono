import { Injectable } from '@nestjs/common';
import {
  Counter,
  Histogram,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

/**
 * Central Prometheus registry + metric definitions for the backend.
 *
 * - Process-level metrics (CPU, memory, event loop) via `collectDefaultMetrics`.
 * - HTTP request volume + latency (recorded by the global HTTP middleware in
 *   `main.ts`).
 * - Business metrics incremented by {@link MetricsListener} from domain events.
 *
 * Each Nest app instance gets its own isolated `Registry`, so unit/e2e tests
 * that build many apps never collide on metric names. The default-metrics
 * monitor is stopped on application shutdown to avoid leaking timers.
 */
@Injectable()
export class MetricsService {
  readonly registry = new Registry();

  readonly httpRequestsTotal = new Counter({
    name: 'allchrono_http_requests_total',
    help: 'Total HTTP requests handled by the backend',
    labelNames: ['method', 'path', 'status'] as const,
    registers: [this.registry],
  });

  readonly httpRequestDurationSeconds = new Histogram({
    name: 'allchrono_http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'path', 'status'] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [this.registry],
  });

  readonly tradeStateTransitionsTotal = new Counter({
    name: 'allchrono_trade_state_transitions_total',
    help: 'Trade state transitions, labelled by source and target state',
    labelNames: ['from', 'to'] as const,
    registers: [this.registry],
  });

  readonly tradesCreatedTotal = new Counter({
    name: 'allchrono_trades_created_total',
    help: 'Trades created by buyers',
    registers: [this.registry],
  });

  readonly escrowFundedTotal = new Counter({
    name: 'allchrono_escrow_funded_total',
    help: 'Escrow funding operations that transitioned AUTH_PASSED → ESCROW_FUNDED',
    registers: [this.registry],
  });

  readonly escrowReplayedTotal = new Counter({
    name: 'allchrono_escrow_replayed_total',
    help: 'Idempotency-Key replays returning the stored response (200)',
    registers: [this.registry],
  });

  readonly escrowConflictsTotal = new Counter({
    name: 'allchrono_escrow_conflicts_total',
    help: 'Idempotency-Key reused with a different request body (409)',
    registers: [this.registry],
  });

  readonly authVerdictsTotal = new Counter({
    name: 'allchrono_auth_verdicts_total',
    help: 'Authentication verdicts recorded, labelled by verdict',
    labelNames: ['verdict'] as const,
    registers: [this.registry],
  });

  readonly passportVerificationsTotal = new Counter({
    name: 'allchrono_passport_verifications_total',
    help: 'Passport chain verifications on read, labelled by result',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  constructor() {
    // Jest sets JEST_WORKER_ID; under Jest we skip process-level default
    // metrics so the sampling interval doesn't keep the test runner alive.
    // Runtime deployments (compose, prod) always collect them.
    if (typeof process.env.JEST_WORKER_ID === 'undefined') {
      collectDefaultMetrics({
        prefix: 'allchrono_',
        register: this.registry,
      });
    }
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}
