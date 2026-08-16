import { NextFunction, Request, Response } from 'express';
import { MetricsService } from './metrics.service';

/**
 * Global HTTP instrumentation middleware (registered in `main.ts`).
 *
 * Runs for every request — including ones rejected by guards (401) or that
 * never match a route (404) — so the metrics and request log are complete.
 *
 * - `path` is the *route template* (`/trades/:id`) when available, which keeps
 *   label cardinality low; literal paths are only used for unmatched routes.
 * - A single JSON log line is written per request with the same fields
 *   Prometheus records, so logs and metrics correlate 1:1.
 */
export function httpMetricsMiddleware(metrics: MetricsService) {
  return (req: Request, res: Response, next: NextFunction) => {
    const start = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const method = req.method;
      const status = String(res.statusCode);
      const path = (req.route?.path ?? req.path) || req.url;

      metrics.httpRequestsTotal.inc({ method, path, status });
      metrics.httpRequestDurationSeconds.observe(
        { method, path, status },
        durationMs / 1000,
      );

      const level =
        res.statusCode >= 500
          ? 'error'
          : res.statusCode >= 400
            ? 'warn'
            : 'log';

      const line = JSON.stringify({
        level,
        msg: `${method} ${req.originalUrl ?? req.url} ${res.statusCode} - ${durationMs.toFixed(1)}ms`,
        service: 'allchrono-backend',
        method,
        path,
        status: res.statusCode,
        durationMs: Number(durationMs.toFixed(1)),
        timestamp: new Date().toISOString(),
      });

      if (level === 'error') {
        process.stderr.write(line + '\n');
      } else {
        process.stdout.write(line + '\n');
      }
    });

    next();
  };
}
