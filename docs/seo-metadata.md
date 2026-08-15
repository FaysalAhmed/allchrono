# SEO Metadata (Canonical, OpenGraph, JSON-LD)

Covers issue #30, verification item **4.1 (Catalogue SEO)**.

## Requirement

Public catalogue pages must include:

- `<link rel="canonical">`
- OpenGraph meta tags (`og:title`, `og:image`, `og:description`)
- JSON-LD structured data

## Implementation

### `frontend/src/app/layout.tsx`

Adds `metadataBase` to the root layout so every relative canonical URL and
OpenGraph URL resolves to an absolute URL. The base defaults to
`http://localhost:3000` and can be overridden with the
`NEXT_PUBLIC_SITE_URL` environment variable for production deployments.

```ts
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  ),
  ...
};
```

Also seeds a shared `openGraph.siteName: 'AllChrono'` + `type: 'website'` so
child pages inherit them.

### `frontend/src/app/page.tsx` (Catalogue)

- Static `metadata` replaced with a dynamic `generateMetadata({ searchParams })`
  so the canonical URL mirrors the current page/status filter exactly.
- `alternates.canonical` points at `SITE_URL/?page=N&status=S` (or `/` when
  both are unset), preventing duplicate-content signals for paginated pages.
- `openGraph` block supplies `title`, `description`, `url`, and inherits
  `siteName`/`type` from the root layout.
- Renders a JSON-LD `<script type="application/ld+json">` with an
  `ItemList` of `Product` nodes. `itemListElement.position` is offset by
  `(page - 1) * PAGE_SIZE` so positions stay globally correct across pages.

### `frontend/src/app/watches/[id]/page.tsx` (Watch detail)

- `generateMetadata` now returns `alternates.canonical` pointing at
  `SITE_URL/watches/{slug ?? id}` and an `openGraph` block including
  `og:image` (the first listing photo, when present).
- Renders a JSON-LD `Product` node with `brand`, `sku`/`mpn`
  (`referenceNumber`), `image`, `condition` (UsedCondition),
  `offers.price`/`priceCurrency: USD`, and an
  `availability` state derived from `watch.available`.

## How to verify

Build and curl the rendered HTML:

```bash
docker compose exec frontend npm run build
curl -s http://localhost:3000/ | grep -E 'rel="canonical"|og:title|application/ld\+json'
curl -s http://localhost:3000/watches/<id> | grep -E 'rel="canonical"|og:title|og:image|application/ld\+json'
```

## Coverage vs. issue #30 checklist

| Item | Status |
|------|--------|
| `<link rel="canonical">` | Implemented (catalogue + watch detail) |
| OpenGraph `og:title` / `og:image` / `og:description` | Implemented (watch detail includes `og:image`) |
| JSON-LD structured data | Implemented (`ItemList` catalogue, `Product` detail) |
| Search-param pagination | Already present (`page.tsx` `searchParams.page`) |
| Client-side idempotency | Already present (`src/lib/api.ts` idempotency key helpers) |
