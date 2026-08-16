# Luxury SVG Watch Placeholder (issue #66)

Watch listings without photos (or with broken image URLs) previously rendered
an empty container with a bare "No photo" caption. This change introduces a
branded, luxury **"Image Not Available"** SVG placeholder so every listing —
card, detail page, and gallery — always shows a polished visual.

## 1. The asset

`frontend/public/images/placeholder-watch.svg`

A fully self-contained SVG (no external fonts, no JS) served statically by
Next.js from `/images/placeholder-watch.svg`. Design language matches the
AllChrono luxury positioning:

- **Backdrop**: deep navy-to-charcoal radial gradient with a soft gold glow.
- **Watch case silhouette**: metallic gold linear-gradient case with lugs,
  crown, dial ring, twelve hour markers (a dashed ring), and gold hands.
- **Brand typography**: serif "ALLCHRONO" wordmark with a thin gold rule.
- **Status typography**: letterspaced "IMAGE NOT AVAILABLE".
- **Verification typography**: gold shield-and-check glyph with
  "AUTHENTICATED PRE-OWNED MARKETPLACE" tagline.

It is `role="img"` with `<title>`/`<desc>` for accessibility when viewed
standalone.

## 2. Fallback strategy (two layers)

### Layer 1 — falsy photo (server-render safe)

`frontend/src/components/WatchImage.tsx` (`'use client'`) is the single image
primitive. It resolves the effective source as:

```
!src || failed ? '/images/placeholder-watch.svg' : src
```

- A missing/empty `photos[0]` is handled **during server rendering** — no
  client-side round-trip needed.
- The component still carries a descriptive `alt` so accessibility is
  preserved even for placeholder images.

### Layer 2 — broken URL (`onError`)

If a photo URL points to a dead/404 asset, the browser fires `error` on the
`<img>` and `WatchImage` flips a `failed` state that swaps the source to the
placeholder. Because the swap is per-image instance state, a single broken
photo never poisons other photos in the same gallery.

### Where it is wired

- `frontend/src/components/WatchCard.tsx` — catalogue/browse cards pass
  `watch.photos[0] ?? ''` through `WatchImage` (replaces the old
  `"No photo"` text).
- `frontend/src/app/watches/[id]/page.tsx` — the detail page hero image uses
  the same component (replaces the old `"No photo"` text).
- `frontend/src/components/WatchGallery.tsx` — the gallery's internal
  `GalleryImage` applies the identical two-layer fallback:
  - **Empty album**: renders the placeholder as the main image (no blank box).
  - **Main view / thumbnails / zoom modal**: each image falls back
    independently on `onError`.
  - `WATCH_PLACEHOLDER` is exported from `WatchImage` and reused so the
    constant lives in one place.

## 3. Files changed

- `frontend/public/images/placeholder-watch.svg` (new)
- `frontend/src/components/WatchImage.tsx` (new)
- `frontend/src/components/WatchCard.tsx`
- `frontend/src/app/watches/[id]/page.tsx`
- `frontend/src/components/WatchGallery.tsx`
- Tests: `WatchCard.spec.tsx` (2 new cases), `WatchGallery.spec.tsx` (new
  suite: placeholder on empty album, default render, thumbnail switching,
  prev/next cycling, zoom + Escape, `onError` fallback)
- `AGENTS.md`, `docs/README.md`, `docker-compose.isolated.yml` (new) — see §5.

## 4. Verification

- Frontend: 51 tests pass (7 suites), `npm run lint` clean, `npx next build`
  OK.
- Manual (isolated stack): `/` catalogue cards and `/watches/REF-3320` hero
  render the SVG when the watch has no photo; a deliberate 404 photo URL in a
  listing swaps to the placeholder after `onError`.

## 5. Supporting change: isolated docker compose runs

Verification runs must never reuse the default `allchrono` project or collide
with its published ports. `docker-compose.isolated.yml` is a compose override
that remaps every container to its own free host port via env vars and wires
the frontend build/runtime to the isolated backend port:

```bash
docker compose -p <project-name> -f docker-compose.yml -f docker-compose.isolated.yml \
  up --build -d
# ... verify ...
docker compose -p <project-name> -f docker-compose.yml -f docker-compose.isolated.yml \
  down -v
```

Defaults: postgres `55432`, backend `3101`, frontend `3300` (each distinct,
none colliding with the base `5432`/`3001`/`3000`). See the **Isolated Docker
Compose Runs** section in `AGENTS.md` for the mandatory workflow.
