# Dealer / Seller Directory — Issue #81

## Overview

This feature adds a public Dealer Directory (`/dealers`) and Dealer Detail Profile (`/dealers/[id]`) to AllChrono, enabling buyers to browse verified sellers, view their watch listings, and inspect trade stats and SLA compliance — all without authentication.

## Architecture

### Database Migration

**`20260817120000_add_dealer_profile_fields`** adds two optional columns to the `users` table:

| Column   | Type         | Purpose                                    |
|----------|--------------|---------------------------------------------|
| `location` | `VARCHAR(255)` | Dealer city/region for directory filtering |
| `bio`      | `TEXT`          | Free-text dealer biography                |

Both columns are nullable; existing users are unaffected.

### Backend Module: `dealers/`

A new NestJS module with public (unauthenticated) endpoints:

| Endpoint              | Method | Auth   | Description                                      |
|-----------------------|--------|--------|--------------------------------------------------|
| `GET /dealers`        | Public | None   | Paginated dealer list with watch counts           |
| `GET /dealers/:id`    | Public | None   | Full dealer profile, watch grid, trade stats      |

Both endpoints are decorated with `@Public()` to bypass the global JWT guard.

**Key files:**
- `backend/src/dealers/dealers.module.ts` — Module declaration
- `backend/src/dealers/dealers.controller.ts` — Route handlers with Swagger docs
- `backend/src/dealers/dealers.service.ts` — Business logic and Prisma queries
- `backend/src/dealers/dto/list-dealers-query.dto.ts` — Query parameter validation (page, limit, location, kycStatus)
- `backend/src/dealers/dto/dealer-response.dto.ts` — Swagger response DTOs

### Dealer List Response Shape

```json
{
  "data": [
    {
      "id": "uuid",
      "firstName": "Amara",
      "lastName": "Okafor",
      "location": "New York, NY",
      "bio": "...",
      "kycStatus": "VERIFIED",
      "createdAt": "2026-01-01T00:00:00Z",
      "watchCount": 3
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

### Dealer Detail Response Shape

Extends the list item with:

```json
{
  "watches": [ /* full Watch objects with status, passport, seller */ ],
  "stats": {
    "totalTrades": 10,
    "shippedTrades": 8,
    "slaComplianceRate": 87
  }
}
```

`slaComplianceRate` is null when no trades have shipped (avoids division by zero).

### Dealer Identification

There is no separate `Dealer` or `Seller` entity. Dealers are `User` records with `roles: ["SELLER"]` (checked via JSON `contains: 'SELLER'` in Prisma). The `kycStatus` field serves as the verification level indicator.

### Frontend Pages

| Route               | Component            | Render Mode | SEO                              |
|---------------------|----------------------|-------------|----------------------------------|
| `/dealers`          | `dealers/page.tsx`   | RSC         | JSON-LD ItemList, canonical, OG   |
| `/dealers/[id]`     | `dealers/[id]/page.tsx` | RSC      | JSON-LD Person, canonical, OG     |

Both pages use server-side rendering (`force-dynamic`) for fresh data and SEO crawlability.

### Components

- **`DealerCard`** (`frontend/src/components/DealerCard.tsx`) — Reusable card for the directory grid. Shows name, location, bio preview, watch count, KYC badge, and links to `/dealers/[id]`.
- **`DealerInitials`** — Extracted initials avatar component, also used by `DealerCard`.

### Watch Detail Seller Link

The watch detail page (`/watches/[id]`) now wraps the seller info card in a `<Link>` to `/dealers/[id]`, with hover underline and "View Profile" label.

### Header Navigation

A new "Dealers" link is added to the main navigation bar, visible to all users (public page).

## Test Coverage

### Backend Unit Tests

- `dealers.service.spec.ts` — Tests `list()` with pagination, location/kycStatus filters; `findById()` with watches and stats; 404 handling; null SLA edge case.
- `dealers.controller.spec.ts` — Tests delegation to service for both endpoints.

### Backend E2E Tests

- `test/e2e/dealer-directory.e2e-spec.ts` — Full integration tests hitting real PostgreSQL:
  - `GET /dealers` — Returns paginated list
  - `GET /dealers?location=Geneva` — Filters by location
  - `GET /dealers?page=abc` — Returns 400 for invalid params
  - `GET /dealers/:id` — Returns full profile with watches and stats
  - `GET /dealers/00000000-...` — Returns 404 for unknown dealer

### Frontend Tests

- `DealerCard.spec.tsx` — Renders name, watch count, location, bio, KYC badge, link href, singular listing text; `DealerInitials` renders initials.

## Seed Data

The seed script now populates `location` and `bio` for the seller user:

```
seller@allchrono.dev → Amara Okafor
  location: "New York, NY"
  bio: "Amara Okafor is a 15-year veteran of the luxury watch trade..."
```

Run `docker compose exec backend npm run seed` to apply.

## Design Decisions

1. **No new entity** — Dealers are existing User records with SELLER role. This avoids schema bloat and keeps the domain model aligned with the spec.
2. **Public endpoints** — The directory is SEO-visible and buyer-friendly; no authentication required.
3. **Server-side rendering** — All pages are RSC for SEO and fast initial paint.
4. **SLA compliance rate** — Computed from shipped trades where `shippedAt <= shipmentSlaDeadline`. Null when no shipped trades exist.
5. **Location filtering** — Case-insensitive `contains` search on the `location` text field, enabling partial matches like "New York" or "Geneva".
