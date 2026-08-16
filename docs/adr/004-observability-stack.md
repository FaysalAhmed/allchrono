# ADR 004: Observability Stack — Metrics, Logs & Traces

## Status

Accepted

## Context

AllChrono needs production-grade observability: a way to understand request
volume/latency/errors, business activity (trades, escrow, passport
verifications), application health, and to debug distributed flows across the
NestJS backend and Next.js frontend. The stack must run entirely via
`docker compose` (no Kubernetes / cloud infra) with a single-command start.

## Decision

Adopt the industry-standard **LGTM** stack, fully containerized:

- **Metrics** — `prom-client` registries exposed on `GET /metrics` by the
  backend (NestJS) and frontend (Next.js route handler), scraped by
  **Prometheus**.
- **Logs** — **structured JSON logging** on stdout, shipped to **Loki** by
  **Promtail** (Docker log discovery).
- **Traces** — **OpenTelemetry** auto-instrumentation in the backend,
  exported over OTLP/HTTP to **Tempo**.
- **Dashboards** — **Grafana** with file-provisioned datasources and
  dashboards.
- **Container metrics** — **cAdvisor** scraped by Prometheus.

### Why these pieces

1. **Events, not sprinkles**: business metrics are derived from the domain
   event bus (`MetricsListener` listens to `trade.*`, `escrow.*`,
   `passport.*`), so there is one auditable place where activity becomes
   metrics and services stay decoupled from the metrics system.
2. **Structured logs > regex scraping**: JSON logs make Loki queries trivial
   (`{container="backend"} | json | level="error"`) and keep the pipeline
   dependency-free (no pino wiring).
3. **Auto-instrumentation**: OpenTelemetry `getNodeAutoInstrumentations()`
   patches `http`/`express` before NestJS boots, giving per-route spans with
   zero changes to service code.
4. **Provisioning in code**: Grafana datasources/dashboards are files under
   `docker/observability/`, so observability is version-controlled and
   reproducible.

## Alternatives Considered

- **Single-purpose SaaS / cloud services**: rejected — out of scope for the
  project's "docker compose only" constraint.
- **Jaeger instead of Tempo**: both work; Tempo pairs natively with the
  Grafana datasource and is the current Grafana Labs default.
- **pino + nestjs-pino**: considered for logs, but a ~60-line `LoggerService`
  implementation gives structured JSON without extra runtime deps.
- **OTel in the frontend (RUM)**: deferred — server metrics + backend traces
  cover the request path; browser instrumentation is a listed follow-up.

## Consequences

- Backend and frontend each expose a public `GET /metrics` endpoint
  (bypassing auth) and a backend `GET /health` probe.
- Backend logs change from NestJS text output to JSON lines on stdout
  (still visible via `docker compose logs`).
- Six new containers are part of `docker compose up`: Prometheus, Loki,
  Promtail, Tempo, cAdvisor, Grafana (Grafana on host port `3002`).
- Data volumes (`prometheus_data`, `loki_data`, `tempo_data`,
  `grafana_data`) persist across restarts.
- Known caveat: cAdvisor cannot enumerate containers on **rootless Docker**
  hosts (storage-layer discovery fails); app process metrics fill the gap.
- Documentation: [`docs/observability/observability.md`](../observability/observability.md).
