import { Global, Module } from '@nestjs/common';
import { MetricsService } from './metrics.service';
import { MetricsController } from './metrics.controller';
import { MetricsListener } from './metrics.listener';

/**
 * Global observability module: Prometheus metrics registry/service, the
 * public `/metrics` + `/health` endpoints, and the event→metric bridge.
 *
 * The HTTP middleware (`httpMetricsMiddleware`) is registered in `main.ts`
 * (not here) because it is a functional Express middleware that needs the
 * `MetricsService` instance resolved from the running app.
 */
@Global()
@Module({
  controllers: [MetricsController],
  providers: [MetricsService, MetricsListener],
  exports: [MetricsService],
})
export class ObservabilityModule {}
