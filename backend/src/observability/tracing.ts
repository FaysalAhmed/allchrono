/**
 * OpenTelemetry bootstrap.
 *
 * This module MUST be imported before any framework/DB module loads (i.e. as
 * the first import in `main.ts`) so that the auto-instrumentation hooks can
 * patch `http`, `express`, etc. before those packages are required.
 *
 * Spans are exported over OTLP/HTTP to Tempo (see `docker-compose.yml` and
 * `docker/observability/tempo/tempo-config.yml`). Tracing can be disabled with
 * `OTEL_SDK_DISABLED=true` (used by local dev and CI where no collector runs).
 */
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import {
  defaultResource,
  resourceFromAttributes,
} from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

const disabled = process.env.OTEL_SDK_DISABLED === 'true';
const endpoint =
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'http://tempo:4318/v1/traces';

if (disabled) {
  // no-op: nothing is patched, zero overhead in test/CI environments
} else {
  const sdk = new NodeSDK({
    resource: defaultResource().merge(
      resourceFromAttributes({ [ATTR_SERVICE_NAME]: 'allchrono-backend' }),
    ),
    traceExporter: new OTLPTraceExporter({ url: endpoint }),
    instrumentations: [getNodeAutoInstrumentations()],
  });
  sdk.start();

  process.on('SIGTERM', () => {
    sdk
      .shutdown()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });
}
