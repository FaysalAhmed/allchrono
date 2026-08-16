# Watch Detail Page (Chrono24-Style) & Horological Metadata

> **Audience**: anyone reviewing or extending the public watch detail surface, plus
> interview preparation. This document explains the issue #65 redesign of
> `/watches/[id]`, the extended `Watch` metadata schema behind it, the new frontend
> components and their test coverage, and the invariants that were preserved.

## 1. Overview

Issue #65 delivered a Chrono24-style luxury watch detail page and the backend schema
to feed it. The page is still a **server-rendered (RSC) public surface** with a small
number of client islands, preserving SEO correctness and the existing
server/client boundary rules documented in
[`frontend-rsc-and-data-strategy.md`](../architecture/frontend-rsc-and-data-strategy.md).

### What changed

- **Backend**: the `Watch` Prisma model and its DTOs gained optional horological
  attributes; the seller card needs location + verification, so `User` gained an
  optional `location` field and the seller sub-object now exposes `location` and
  `kycStatus`.
- **Frontend**: `/watches/[id]` was rebuilt from a single two-panel page into a
  breadcrumb + media gallery + purchase box + specifications matrix + passport
  timeline layout, using five new components.
- **Seed**: the three demo watches now carry full metadata and multi-photo galleries;
  the seller has a dealer location.

## 2. Backend Schema Extension (issue #65)

### 2.1 `Watch` model — horological attributes

All new attributes are **nullable** so legacy listings still create and render.

| Field | Type | Purpose |
| :--- | :--- | :--- |
| `yearOfProduction` | `Int?` | Production year, shown as a badge and in Basic Info |
| `caseMaterial` | `String?` | e.g. "Steel" |
| `braceletMaterial` | `String?` | Bracelet / strap material |
| `caseDiameter` | `String?` | e.g. "41mm" (string, not a number — watchmakers quote varied units) |
| `bezelMaterial` | `String?` | e.g. "Black ceramic" |
| `waterResistance` | `String?` | e.g. "300m / 30atm" |
| `dialColor` | `String?` | e.g. "Black" |
| `movement` | `String?` | e.g. "Automatic" |
| `powerReserve` | `String?` | e.g. "70h" |
| `caliber` | `String?` | e.g. "Cal. 3230" |
| `boxAndPapers` | `Boolean @default(false)` | Whether original box + papers ship |

Migration: `20260816094934_add_watch_horological_metadata` (pure `ALTER TABLE ...
ADD COLUMN`, plus `ADD COLUMN location TEXT` on `users`).

### 2.2 `User` model — dealer location

- `location String?` — free-text dealer location rendered on the dealer card.
- The watch detail `seller` sub-object now selects `id, firstName, lastName, location,
  kycStatus`. `kycStatus` drives the "Verified dealer" badge (`VERIFIED`).

### 2.3 DTOs

- `CreateWatchDto` gains the same optional fields with `class-validator` guards:
  `@IsOptional()`, `@IsInt()/@Min(1900)/@Max(2100)` for the year,
  `@IsString()` for the text attributes, `@IsBoolean()` for `boxAndPapers`.
- `WatchDto` exposes the new fields (`?`/`null`-aware) and extends `WatchSellerDto`
  with `location?` and `kycStatus?`.
- `WatchesService.create` writes `?? null` defaults; `formatWatch` normalises reads to
  `null` (and `false` for `boxAndPapers`) so the API shape is stable even when the
  columns are empty.

### 2.4 Invariants preserved

- Append-only passport ledger: untouched (new watch fields are on `watches`, not
  `ledger_entries`; the `BEFORE UPDATE OR DELETE` trigger still guards the ledger).
- At-most-one non-terminal Trade per watch: unchanged (partial unique index).
- 7% commission: unchanged — commission math lives in `tradeAmounts` (seed) and
  `PriceBreakdown` (UI) but the source of truth is the Trade `commission` column.

## 3. Frontend Page Anatomy

`app/watches/[id]/page.tsx` is an `async` server component (Next 14, `force-dynamic`).
Structure:

```
├── Breadcrumb            (Home › Luxury Watches › [Brand] › [Model])
├── Grid [gallery | purchase box]
│   ├── WatchGallery       (client island — carousel + zoom)
│   └── purchase box
│       ├── Title + condition/year/status badges
│       ├── Price          (formatPrice)
│       ├── PriceBreakdown (7% commission split)
│       ├── BuyButton / unavailable notice
│       ├── DealerCard     (verified badge, location, SLA, escrow)
│       └── serial/passport dl
├── Specifications         (SpecificationsMatrix — 3 groups)
└── Service Passport       (PassportTimeline — chain verification)
```

### 3.1 `WatchGallery` (client)

- Main viewer + thumbnail rail (`role="tablist"`), keyboard/Escape-close zoom modal.
- `cursor-zoom-in` main image opens the full-size dialog; clicking the backdrop or the
  close button (or pressing Escape) closes it.
- No photos → "No photo" placeholder. Single photo → no thumbnail rail.
- Uses plain `<img>` to stay consistent with the current `develop` baseline (the
  `next/image` migration lives in PR #84 and is not merged yet).

### 3.2 `PriceBreakdown`

Pure server-rendered math component (no interactivity). Exports the helpers
`commissionFor(gross)` and `netFor(gross)` (7% rounded to cents) so the same
arithmetic is unit-tested in isolation and could be reused in the seller console.
Renders: asking price, "AllChrono escrow commission (7%)", seller receives.

### 3.3 `DealerCard`

Server component taking `Watch['seller']`. Shows initials avatar, name, `location`,
and a `role="status"` badge: **"Verified dealer"** when `kycStatus === 'VERIFIED'`,
else **"Dealer"**. Static SLA line "Ships within 48h" plus "Escrow secured" — the
per-trade `shipmentSlaDeadline` remains the authoritative SLA once a trade is
ESCROW_FUNDED (see trade views).

### 3.4 `SpecificationsMatrix`

Three groups matching the issue spec:

| Group | Rows |
| :--- | :--- |
| **Basic Information** | Brand, Model, Reference number, Year of production, Condition, Box & papers |
| **Caliber & Movement** | Movement, Power reserve, Caliber |
| **Case & Dial** | Case material, Case diameter, Bezel, Water resistance, Dial color, Bracelet / strap |

Rows with `undefined`/`null`/empty values are omitted (a watch that never entered
metadata renders a tidy, non-empty-looking table).

### 3.5 `PassportTimeline`

Replaces the page-local `PassportChain`. Server component taking the public passport
response. Renders the `Chain verified` / `Chain integrity FAILED` `role="status"`
badge, and each ledger entry with its `prev`/`this` SHA-256 hashes (truncated for
readability, full value in `title`), keeping the append-only chain visible to buyers.

### 3.6 `BuyButton` label

`BuyButton` gained an optional `label` prop (default `'Buy now'`). The detail page
uses **"Buy Now with Escrow Security"** for the CTA; other surfaces keep the default.
The 401 → `/login?next=...` redirect behaviour is unchanged.

## 4. Seed Data

Each of the three `SEED_WATCHES` now has:

- Full horological attributes (e.g. REF-1044: Rolex Submariner Date, 2021, steel case,
  black ceramic bezel, Cal. 3230, box & papers).
- **Three photos** per watch to exercise the gallery/thumbnails.
- The seller user (`seller@allchrono.dev`) has `location: 'Geneva, Switzerland'` and
  `kycStatus: 'VERIFIED'` → the dealer card renders "Verified dealer".

Ledger entries remain deterministic (`SEED_EPOCH`, canonical JSON, SHA-256 chain) —
the seed only changed the *descriptive* columns, never the passport chain.

## 5. Test Coverage

### Backend (`backend/src/watches/watches.service.spec.ts`)

- `create` persists all horological fields (asserted on `watch.create` call data).
- `findOne` exposes horological metadata and the extended seller card fields
  (`location`, `kycStatus`).
- `findOne` normalises absent optional columns to `null`/`false`.

### Frontend (jest + Testing Library)

| Spec | Covers |
| :--- | :--- |
| `WatchGallery.spec.tsx` | main image, thumbnail switch, zoom open/close, Escape close, no-photo placeholder |
| `PriceBreakdown.spec.tsx` | 7% breakdown rendering + `commissionFor`/`netFor` rounding |
| `DealerCard.spec.tsx` | verified vs plain badge, location, SLA/escrow lines |
| `SpecificationsMatrix.spec.tsx` | three groups, values, omission of absent rows |
| `PassportTimeline.spec.tsx` | verified/failed badge, entry labels, hash links, empty ledger |
| `BuyButton.spec.tsx` | custom label rendering, default label, 401 → login redirect |

## 6. Validation Performed

- `npm run test` backend: **16 suites / 155 tests pass**; `npm run build` passes.
- `npm test` frontend: **12 suites / 63 tests pass**; `tsc --noEmit` clean;
  `next lint` clean; `next build` passes (watch detail route builds as dynamic ƒ).
- Full stack smoke test ran on an **isolated compose project** (`-p allchrono-dev65`)
  on non-conflicting host ports (5434 / 3102 / 3103): `prisma migrate dev` applied the
  new migration, seed populated the new columns, and `GET /watches/REF-1044` returned
  the new fields plus seller `location`/`kycStatus`. The rendered page HTML contained
  the breadcrumb, dealer card, specifications, gallery thumbnails, and the passport
  "Chain verified" badge. The stack was torn down afterwards (`down -v`) and the
  override file deleted.
- Note: `trade-lifecycle.e2e-spec.ts` fails on `develop` today (the spec asserts a
  `res.body.data` envelope the controller does not produce) — pre-existing, unrelated
  to this change; the `passport-verification` e2e suite passes.

## 7. One Thing To Improve

The dealer-card SLA ("Ships within 48h") is a static label. A stronger version would
surface the actual per-trade `shipmentSlaDeadline` from the watch's active trade on the
public detail page (or a seller-level `defaultShippingSla`), so buyers see the same SLA
the escrow workflow enforces. This is deferred because a public listing has no trade
yet, and adding a computed trade-derived SLA would couple the public catalogue to the
trade lifecycle.
