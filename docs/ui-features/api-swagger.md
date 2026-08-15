# 📚 AllChrono API — Swagger / OpenAPI Documentation

This document describes the interactive API documentation served by the NestJS backend via `@nestjs/swagger`.

---

## 1. What Was Added

| Piece | Location | Purpose |
|---|---|---|
| `@nestjs/swagger` + `swagger-ui-express` + `@types/swagger-ui-express` | `backend/package.json` | OpenAPI document generation + interactive UI |
| `SwaggerModule` bootstrap | `backend/src/main.ts` | Builds the OpenAPI document and mounts the UI |
| Response DTOs | `backend/src/identity/dto/user-profile.dto.ts`, `auth-login-response.dto.ts`<br>`backend/src/watches/dto/watch.dto.ts`<br>`backend/src/trading/dto/trade.dto.ts`<br>`backend/src/passport/dto/passport-response.dto.ts` | Typed `@ApiOkResponse`/`@ApiCreatedResponse` models for every endpoint |
| Request DTO annotations | All 8 request DTOs (login, create-watch, list-watches-query, create-trade, mark-shipped, dispute, record-verdict, fund-escrow, get-passport-query) | `@ApiProperty` descriptions, enums, examples on each field |
| Controller decoration | All 6 controllers (auth, watches, trading, authentication, escrow, passport) | `@ApiTags`, `@ApiOperation`, `@ApiBearerAuth`, `@ApiParam`, `@ApiHeader`, `@ApiResponse` |

## 2. Where to Find It

Once the backend is running (e.g. `docker compose up --build`):

- **Swagger UI**: `http://localhost:3001/api`
- **OpenAPI JSON**: `http://localhost:3001/api-json`

## 3. How to Use the UI

1. **Login** — call `POST /auth/login` with the seeded credentials
   (`buyer@allchrono.dev` / `password123`). Copy the returned `token`.
2. **Authorize** — click the **Authorize** button, paste the token, click *Authorize*. All `🔒` (bearer-protected) endpoints now send `Authorization: Bearer <token>`.
3. **Fund escrow** — `POST /trades/:id/fund-escrow` requires an `Idempotency-Key` **header**, documented on the endpoint. Replays return `200`, a same-key/different-body returns `409`.

## 4. Documented API Surface (18 Operations / 6 Tags)

| Tag | Endpoints |
|---|---|
| `auth` | `POST /auth/login`, `GET /auth/me` |
| `watches` | `POST /watches`, `GET /watches`, `GET /watches/:id` |
| `trading` | `POST /trades`, `GET /trades`, `GET /trades/:id`, `POST /trades/:id/submit-for-auth`, `mark-shipped`, `mark-delivered`, `dispute` |
| `authentication` | `POST /trades/:id/authentication-verdict` |
| `escrow` | `POST /trades/:id/fund-escrow`, `release`, `refund-pre-ship`, `refund-post-delivery` |
| `passport` | `GET /passport/by-serial/:serial` (public) |

## 5. Response Models — Notes

- **`TradeDto`** models the *role projection*: `projection`, `commission`, `netPayout`, `shipmentSlaDeadline` (SELLER/ADMIN); `buyerFundedAmount`, `disputeDeadline` (BUYER/ADMIN). Mirrors `formatTradeProjection` in `backend/src/trading/trading.service.ts`.
- **`WatchDto`** mirrors `formatWatch` in `backend/src/watches/watches.service.ts` (including derived `status`/`available`).
- **`PassportResponseDto`** documents `verified`, the hash-chain ledger entries and pagination, matching `getBySerial` in `backend/src/passport/passport.service.ts`.
- **`AuthLoginResponseDto`** wraps the JWT + sanitized `UserProfileDto`, matching `AuthService.login`.

## 6. Auth Wiring

`JWT-auth` is registered in `main.ts` via `DocumentBuilder.addBearerAuth(...)`. Endpoints behind `JwtAuthGuard` are marked with `@ApiBearerAuth()` and appear with a lock in the UI. Public endpoints (`@Public()` on watches list/detail and passport by-serial) are unsecured.

## 7. Verification

- `npm run build` passes.
- Booting the API (`node dist/main`) and curling `GET /api-json` returns `200` with 18 paths, the `JWT-auth` scheme, and all request/response schemas; `GET /api` serves the Swagger UI.
- Backend unit tests: 150 passed; the 3 pre-existing `watches.service.spec.ts` failures are unrelated to this change (reproduced on the base branch).
