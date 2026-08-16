# Observability — Metrics, Logs & Traces

AllChrono ships a full observability stack (the industry-standard **LGTM** trio — **L**oki, **G**rafana, **T**empo, plus **M**etrics via Prometheus) entirely through `docker compose`. Every application also emits **structured JSON logs**, so logs, metrics and traces can be correlated in one place.

---

## 1. Architecture Overview

```
                        ┌──────────────────────────────────────────────┐
                        │                 Grafana :3002                │
                        │   dashboards · explore · alerts (admin/admin)│
                        └───────┬──────────────┬───────────┬───────────┘
                                │              │           │
                Prometheus :9090│          Loki :3100 │  Tempo :3200
                (metrics store) │      (log store)    │  (trace store)
                ┌───────────────┴──────┐  ┌───────────┴──────────┐  ┌─────┴───────────┐
                │  backend:3001/metrics│  │ promtail              │  │ backend OTLP/HTTP│
                │  frontend:3000/metrics│ │ (reads Docker logs →  │  │ http://tempo:4318│
                │  cadvisor:8080/metrics│ │  pushes to Loki)      │  │  (auto-instr.)   │
                └───────────────────────┘  └──────────────────────┘  └─────────────────┘
```

| Component | Port | Purpose |
|---|---|---|
| **Grafana** | `3002` | Dashboards, Explore (PromQL/LogQL/TraceQL), datasources auto-provisioned |
| **Prometheus** | `9090` | Scrapes `backend:3001/metrics`, `frontend:3000/metrics`, `cadvisor:8080/metrics` |
| **Loki** | `3100` | Log aggregation store |
| **Promtail** | — | Discovers Docker containers and ships `stdout/stderr` to Loki |
| **Tempo** | `3200` (API), `4317`/`4318` (OTLP) | Distributed-trace store; receives OTLP from the backend |
| **cAdvisor** | `8080` | Container CPU/memory/network/disk metrics |

> Ports `3000` (frontend) and `3001` (backend) are already taken, so Grafana
> runs on **`3002`**.

---

## 2. Quick Start

Bring up the whole stack (apps + observability) with the single command:

```bash
docker compose up --build
```

Then open:

- **Grafana**: <http://localhost:3002> — login `admin` / `admin`
  - *AllChrono Backend* dashboard — HTTP volume/latency/errors, business metrics, process health
  - *AllChrono Resources* dashboard — app CPU/memory + container metrics (cAdvisor)
- **Prometheus**: <http://localhost:9090/targets> — verify all targets are `UP`
- **Loki / Tempo**: query through Grafana **Explore** (Loki datasource → `{container="backend"}`; Tempo datasource → search by `service.name`)

The backend exports traces automatically; logs are collected automatically.
No extra configuration is needed on the host.

---

## 3. Metrics (Prometheus)

### 3.1 Backend — `GET /metrics` (public)

Registered in `backend/src/observability/observability.module.ts`.

| Metric | Type | Labels | Meaning |
|---|---|---|---|
| `allchrono_http_requests_total` | counter | `method, path, status` | Every HTTP request |
| `allchrono_http_request_duration_seconds` | histogram | `method, path, status` | Request latency buckets |
| `allchrono_trades_created_total` | counter | — | Trades created |
| `allchrono_trade_state_transitions_total` | counter | `from, to` | State-machine transitions |
| `allchrono_escrow_funded_total` | counter | — | `AUTH_PASSED → ESCROW_FUNDED` |
| `allchrono_escrow_replayed_total` | counter | — | Idempotency-Key replays (200) |
| `allchrono_escrow_conflicts_total` | counter | — | Same key + different body (409) |
| `allchrono_auth_verdicts_total` | counter | `verdict` | Authentication verdicts |
| `allchrono_passport_verifications_total` | counter | `result` (`verified`/`tampered`) | Passport chain checks |
| `allchrono_process_*`, `allchrono_nodejs_*` | — | — | CPU, memory, event-loop (default metrics) |

`path` uses the **route template** (`/trades/:id`) — not the literal URL — to
keep label cardinality low.

**How business metrics are recorded**: a single listener
(`metrics.listener.ts`) consumes the domain events the app already emits
(`trade.created`, `trade.state.changed`, `escrow.replayed`, …). The escrow
service additionally emits `escrow.replayed` / `escrow.conflict`, and the
passport service emits `passport.verification`, so idempotency and ledger
integrity are observable.

### 3.2 Frontend — `GET /metrics`

Exposed by `frontend/src/app/metrics/route.ts` (Node runtime, `force-dynamic`):

| Metric | Meaning |
|---|---|
| `allchrono_frontend_process_*` / `nodejs_*` | Next.js server CPU/memory/event-loop |
| `allchrono_frontend_catalogue_views_total` | Catalogue server renders |
| `allchrono_frontend_watch_detail_views_total` | Watch-detail server renders |

The registry lives in `frontend/src/lib/metrics.ts` and is only imported by
server code, so `prom-client` never enters the browser bundle.

### 3.3 cAdvisor + node-exporter-style container metrics

`cadvisor:8080/metrics` provides per-container CPU, memory, network and disk.
Panels in *AllChrono Resources* filter on the `name` label.

> **Known caveat**: on **rootless Docker** hosts, cAdvisor cannot discover
> container storage layers, so its per-container series may be empty. The
> *Application Process Resources* row uses the apps' own `prom-client` metrics
> and works everywhere.

---

## 4. Logs (Loki)

### 4.1 Structured JSON logging (backend)

- `JsonLoggerService` (`backend/src/observability/json-logger.ts`) replaces the
  default Nest logger: every line is one JSON object on `stdout`/`stderr`.
  Registered in `main.ts` via `NestFactory.create(AppModule, { logger: ... })`.
- The HTTP middleware (`http-metrics.middleware.ts`) writes one JSON line per
  request with `level`, `msg`, `service`, `method`, `path`, `status`,
  `durationMs`, `timestamp`. `level` becomes `warn`/`error` for 4xx/5xx.

Example line:

```json
{"level":"log","msg":"GET /trades 200 - 11.6ms","service":"allchrono-backend","method":"GET","path":"/trades","status":200,"durationMs":11.6,"timestamp":"2026-08-16T07:23:24.352Z"}
```

### 4.2 Shipping (Promtail)

`docker/observability/promtail/promtail-config.yml` uses Docker service
discovery (`docker_sd_configs`) to scrape every container's logs and pushes
them to `loki:3100`. Labels added: `container`, `stream`, `container_ip`.

**Querying in Grafana Explore (Loki)**

```
{container="backend"}                          # backend logs
{container="frontend"} | json                  # frontend, parsed JSON fields
{container="backend"} | json | level="error"   # backend errors
```

---

## 5. Traces (Tempo)

The backend is instrumented with **OpenTelemetry auto-instrumentation**
(`backend/src/observability/tracing.ts`), initialized as the *first* import in
`main.ts` so `http`/`express`/`pg` are patched before NestJS loads. Spans are
exported over **OTLP/HTTP** to `http://tempo:4318/v1/traces`.

Environment controls:

| Env var | Default | Purpose |
|---|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://tempo:4318/v1/traces` | Trace collector endpoint |
| `OTEL_SDK_DISABLED` | `false` | `true` = no tracing (tests/CI) |

**Querying in Grafana Explore (Tempo)**: search by `service.name =
allchrono-backend`, or open a span from the *Service Graph*. Every HTTP span
carries the route as its span name (`GET /trades/:id`), so you can jump from a
slow endpoint in a dashboard to the actual trace.

---

## 6. Dashboards (Grafana)

Pre-provisioned under `docker/observability/grafana/provisioning/`:

- `datasources/datasources.yml` — Prometheus (default), Loki, Tempo.
- `dashboards/allchrono-backend.json` — HTTP traffic, error ratio, p50/p95
  latency, business activity, process health.
- `dashboards/allchrono-containers.json` — application process resources +
  cAdvisor container metrics.

Reload: provisioning is file-based; Grafana picks up changes automatically
(30s `updateIntervalSeconds`).

---

## 7. Directory Layout

```
docker/observability/
├── prometheus/prometheus.yml          # scrape config
├── loki/loki-config.yml               # Loki single-binary config
├── promtail/promtail-config.yml       # Docker log discovery → Loki
├── tempo/tempo-config.yml             # OTLP receiver + local storage
└── grafana/provisioning/
    ├── datasources/datasources.yml
    └── dashboards/
        ├── dashboards.yml
        ├── allchrono-backend.json
        └── allchrono-containers.json

backend/src/observability/
├── observability.module.ts            # global module
├── metrics.service.ts                 # registry + metric definitions
├── metrics.controller.ts              # GET /metrics, GET /health (public)
├── metrics.listener.ts                # domain events → counters
├── http-metrics.middleware.ts         # per-request metrics + JSON log
├── json-logger.ts                     # structured JSON LoggerService
└── tracing.ts                         # OpenTelemetry bootstrap (first import)

frontend/src/
├── lib/metrics.ts                     # frontend registry + counters
└── app/metrics/route.ts               # GET /metrics (Node runtime)
```

---

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| Grafana datasources missing | `docker compose restart grafana`; check `provisioning/datasources` YAML |
| Prometheus target `DOWN` | `curl http://localhost:3001/metrics` and `curl http://localhost:3000/metrics`; check app logs |
| No logs in Loki | `docker compose logs promtail` — it must mount `/var/run/docker.sock` |
| No traces in Tempo | Check `OTEL_EXPORTER_OTLP_ENDPOINT`; ensure `OTEL_SDK_DISABLED=false`; generate API traffic |
| Port conflicts | Grafana uses `3002`; Prometheus `9090`; Loki `3100`; Tempo `3200`/`4317`/`4318` |

---

## 9. What's Deliberately Not Included

- **Frontend tracing (RUM)**: the Next.js app is not OTel-instrumented; server
  metrics + backend traces already cover request flows. Adding browser RUM
  (e.g. Grafana Faro) is a natural follow-up.
- **Alerting**: Prometheus + Grafana alert rules are pre-wired patterns but
  deliberately left unconfigured — alerting thresholds are a product decision.
- **Metrics for PostgreSQL**: adding a `postgres-exporter` container is a
  one-line addition and an obvious next step.
