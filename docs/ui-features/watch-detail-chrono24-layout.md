# Watch Detail Page — Chrono24-Style Layout (issue #65)

The watch detail page (`/watches/[id]`, resolvable by UUID, reference number,
serial, or slug) was redesigned to mirror the Chrono24 luxury-marketplace
layout: breadcrumb navigation, a media gallery, a purchase box with a
transparent fee breakdown, a specifications matrix, and a visual cryptographic
passport timeline.

## 1. Layout

```
Breadcrumb: Home › Luxury Watches › [Brand] › [Model]
┌──────────────────────────────┬──────────────────────────────┐
│  WatchGallery                │  Brand / Model / meta        │
│  (main photo · thumbnails ·  │  Condition badge             │
│   prev/next · zoom modal)    │  Price + 7% fee breakdown    │
│                              │  Buy Now with Escrow Security│
│                              │  Escrow explanation note     │
│                              │  Verified-dealer card        │
├──────────────────────────────┴──────────────────────────────┤
│  Specifications (3-column matrix)                           │
│  Cryptographic Service Passport (visual hash-chain timeline)│
└─────────────────────────────────────────────────────────────┘
```

## 2. Components

### `frontend/src/app/watches/[id]/page.tsx` (server component)

- **Breadcrumb**: `Home › Luxury Watches › [Brand] › [Model]`. `Home` and
  `Luxury Watches` link back to the catalogue (`/`); brand and model are
  presentational. `aria-label="Breadcrumb"` with an `<ol>`.
- **Purchase box**:
  - Brand eyebrow, model heading, meta line (`Reference {ref} · {year}`).
  - Condition badge plus an amber "Sold / In trade" badge when
    `watch.available === false`.
  - Price panel with a transparent breakdown computed by
    `computePriceBreakdown` (`lib/pricing.ts`): asking price, platform
    commission (−7%), seller receives. This mirrors the backend's exact
    rounding (`Math.round(price * 0.07 * 100) / 100`) so the UI number always
    equals the escrow figures.
  - CTA: `BuyButton` now reads **"Buy Now with Escrow Security"** with an
    escrow-explanation line underneath.
  - **Dealer card**: seller initials avatar, name, and a **"Verified AllChrono
    dealer"** badge driven by `seller.kycStatus === 'VERIFIED'` (new field on
    the public watch DTO). SLA line shows the marketplace shipping window
    ("Ships within 3 business days" — the per-trade SLA deadline is set at
    purchase, not on the listing).

### `frontend/src/components/WatchGallery.tsx` (client component)

- Main photo viewer (square, `object-cover`) with `cursor-zoom-in`.
- Prev/next chevrons and a thumbnail strip (`role="tablist"`) when more than
  one photo exists; the selected thumbnail is highlighted.
- **Zoom modal**: clicking the main photo opens a full-screen overlay
  (`role="dialog"`, `aria-modal`) with the enlarged image; closes via the ✕
  button, a backdrop click, or the `Escape` key (window keydown listener).
- Empty `photos` renders a "No photo" placeholder.
- Thumbnail images use empty `alt` (presentational); the main image carries a
  descriptive `alt` including the current index (`photo 1 of 3`).

### `frontend/src/components/SpecificationsMatrix.tsx` (server component)

Three groups rendered from the watch's horological fields; a null field shows
`—` (never a fabricated value):

- **Basic information**: Brand, Model, Reference number, Year of production,
  Condition, Box and papers (Yes/No).
- **Caliber & movement**: Movement, Caliber, Power reserve.
- **Case & dial**: Case material, Diameter, Bracelet material, Bezel, Water
  resistance, Dial color.

### Passport timeline (inline in the page)

The existing ledger list was upgraded to a **visual timeline**: a vertical
connector rail with a filled dot per entry, numbered and dated, showing the
payload, and `prev:`/`this:` hashes (truncated, full hash on hover). The
header keeps the serial number and the **"Chain verified" / "Chain integrity
FAILED"** integrity badge. The timeline dots turn red when the chain fails.

## 3. Backend & data

- New optional `Watch` columns (`docs/adr/005-watch-horological-schema.md`)
  surfaced through `GET /watches/:id` and `GET /watches`.
- `WatchSellerDto` now exposes `kycStatus` for the dealer badge.
- Seed data carries spec sheets for all three demo watches (Rolex
  Submariner 2021, Omega Speedmaster 2019, Patek Philippe Nautilus 2020).
- The seller create-listing form is unchanged: the new fields are optional, so
  existing listings render with `—` where values are absent.

## 4. Design decisions

- **Data-driven over hard-coded**: the matrix and dealer badge render real
  fields; nothing is invented client-side.
- **Single photo in seed**: seed watches have one photo, so the thumbnail
  strip and arrows only appear on listings with multiple photos. The gallery's
  multi-photo interactions are covered by unit tests.
- **Location omitted**: the dealer card intentionally shows no location — the
  domain has no seller-location field. Adding one would be a schema change
  beyond this issue's scope.

## 5. Verification

- Backend: `npm test` 16 suites / 154 tests pass, `npm run build` OK, lint
  clean for touched files (only the 13 pre-existing errors remain).
- Frontend: `npm test` 8 suites / 53 tests (pricing, gallery, existing
  suites), `npm run lint` clean, `npx next build` OK.
- Manual: `/watches/REF-3320` renders breadcrumb, fee breakdown, matrix,
  verified-dealer badge, and a 5-entry verified passport timeline;
  `/watches/REF-1044` (DRAFT) shows the "In trade / no longer available"
  state instead of the CTA.
