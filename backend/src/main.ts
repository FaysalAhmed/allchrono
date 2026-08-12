import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.enableCors();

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
