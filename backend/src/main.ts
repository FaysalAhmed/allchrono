// MUST be the first import so OpenTelemetry patches http/express before any
// framework module is loaded. No-op when OTEL_SDK_DISABLED=true.
import './observability/tracing';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { JsonLoggerService } from './observability/json-logger';
import { MetricsService } from './observability/metrics.service';
import { httpMetricsMiddleware } from './observability/http-metrics.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new JsonLoggerService(),
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.enableCors();

  const metrics = app.get(MetricsService);
  app.use(httpMetricsMiddleware(metrics));

  const config = new DocumentBuilder()
    .setTitle('AllChrono API')
    .setDescription(
      'AllChrono — authenticated luxury-watch trading.\n\n' +
        '- **Auth**: call `POST /auth/login` and send the returned token as `Authorization: Bearer <token>` (use the *Authorize* button).\n' +
        '- **Idempotency**: `POST /trades/:id/fund-escrow` requires an `Idempotency-Key` header; replays return 200, same key + different body returns 409.\n' +
        "- **Trade projections**: buyers and sellers see different Trade shapes (see `projection`); neither sees the other's payment details.\n" +
        '- **Passport**: `GET /passport/by-serial/:serial` is public and verifies the append-only hash chain on read (`verified`).\n' +
        '- **State machine**: DRAFT → PENDING_AUTH → AUTH_PASSED → ESCROW_FUNDED → SHIPPED → DELIVERED → RELEASED, with DISPUTED/refund/terminal branches (see docs/walkthrough.md).',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT returned by POST /auth/login',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: { persistAuthorization: true },
    customSiteTitle: 'AllChrono API — Swagger',
  });

  await app.listen(3001);
}
bootstrap();
