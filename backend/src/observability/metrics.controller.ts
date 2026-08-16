import { Controller, Get, Header } from '@nestjs/common';
import { ApiExcludeController, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MetricsService } from './metrics.service';
import { Public } from '../identity/decorators/public.decorator';

/**
 * Observability endpoints. Both are public (they must bypass the global
 * `JwtAuthGuard`) and excluded from Swagger since they are consumed by
 * Prometheus / health checks rather than by API clients.
 */
@ApiTags('observability')
@ApiExcludeController()
@Controller()
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Public()
  @Get('/metrics')
  @ApiOperation({ summary: 'Prometheus metrics endpoint (public)' })
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  async scrape(): Promise<string> {
    return this.metrics.getMetrics();
  }

  @Public()
  @Get('/health')
  @ApiOperation({ summary: 'Liveness/readiness probe (public)' })
  health() {
    return {
      status: 'ok',
      service: 'allchrono-backend',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
