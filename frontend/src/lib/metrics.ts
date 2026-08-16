import { Counter, Registry, collectDefaultMetrics } from 'prom-client';

/**
 * Frontend (Next.js server) Prometheus registry.
 *
 * Only ever imported by server code — the `/metrics` route handler
 * (`src/app/metrics/route.ts`) and the server components that bump the page
 * view counters — so prom-client never reaches the browser bundle.
 *
 * Process-level metrics (CPU, memory, event loop) are collected only at
 * runtime (never under Jest, which sets `JEST_WORKER_ID`) so the sampling
 * interval doesn't keep the test runner alive.
 */
const registry = new Registry();

if (typeof process.env.JEST_WORKER_ID === 'undefined') {
  collectDefaultMetrics({
    prefix: 'allchrono_frontend_',
    register: registry,
  });
}

export const catalogueViewsTotal = new Counter({
  name: 'allchrono_frontend_catalogue_views_total',
  help: 'Number of catalogue page server renders',
  registers: [registry],
});

export const watchDetailViewsTotal = new Counter({
  name: 'allchrono_frontend_watch_detail_views_total',
  help: 'Number of watch detail page server renders',
  registers: [registry],
});

export async function renderFrontendMetrics(): Promise<string> {
  return registry.metrics();
}
