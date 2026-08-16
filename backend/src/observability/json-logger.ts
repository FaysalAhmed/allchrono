import { LoggerService } from '@nestjs/common';

/**
 * Structured JSON logger.
 *
 * Every log line is emitted as a single JSON object on stdout (stderr for
 * errors) so that Promtail can ship them verbatim to Loki and Grafana can
 * parse fields (`level`, `msg`, `context`, `service`, `extra`) without any
 * regex scraping. This keeps the pipeline simple and robust.
 *
 * Registered in `main.ts` via `app.useLogger(new JsonLoggerService())`.
 */
type LogLevel = 'log' | 'error' | 'warn' | 'debug' | 'verbose';

export class JsonLoggerService implements LoggerService {
  private write(
    level: LogLevel,
    message: unknown,
    ...optionalParams: unknown[]
  ) {
    const params = optionalParams.filter((p) => p !== undefined);

    let context: string | undefined;
    if (params.length > 0 && typeof params[params.length - 1] === 'string') {
      context = params[params.length - 1] as string;
    }
    const extra = params.filter((p) => p !== context);

    const record: Record<string, unknown> = {
      level,
      msg: message instanceof Error ? message.message : String(message),
      context,
      service: 'allchrono-backend',
      timestamp: new Date().toISOString(),
    };

    if (message instanceof Error && message.stack) {
      record.stack = message.stack;
    }
    if (extra.length === 1) {
      record.extra = extra[0];
    } else if (extra.length > 1) {
      record.extra = extra;
    }

    const line = JSON.stringify(record);
    if (level === 'error') {
      process.stderr.write(line + '\n');
    } else {
      process.stdout.write(line + '\n');
    }
  }

  log(message: unknown, ...optionalParams: unknown[]) {
    this.write('log', message, ...optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]) {
    this.write('error', message, ...optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]) {
    this.write('warn', message, ...optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]) {
    this.write('debug', message, ...optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]) {
    this.write('verbose', message, ...optionalParams);
  }
}
