# Frontend Performance Optimization

Status: **Implemented** — issue #64
Related: [frontend-rsc-and-data-strategy.md](./frontend-rsc-and-data-strategy.md)

## Summary

Optimizes frontend delivery speed across the public catalogue and watch-detail
surfaces: image optimization + preloading, static-asset caching, compression,
and self-hosted font delivery. All changes live in the Next.js App Router
frontend (`frontend/`).

---

## 1. Image Optimization (`next/image`)

### 1.1 Config (`frontend/next.config.mjs`)

```js
images: {
  formats: ['image/avif', 'image/webp'],
  remotePatterns: [
    { protocol: 'https', hostname: 'images.allchrono.dev', pathname: '/**' },
    { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
  ],
  minimumCacheTTL: 86400,
}
```

- **`formats: ['image/avif', 'image/webp']`** — AVIF is preferred, WebP is the
  fallback, driven by the browser `Accept` header (Next 16's own docs warn AVIF
  encodes ~50% slower but compresses ~20% better than WebP; measured here:
  ~2.2 KB AVIF vs ~4.1 KB JPEG for the same demo photo).
- **`remotePatterns`** — allow-list of demo hosts only. The repository seed
  (`backend/prisma/seed.js`) uses `images.allchrono.dev`; the running demo
  dataset (sibling `allchrono` project) uses `images.unsplash.com`. No
  wildcard/mirror-anyone patterns are used. `domains` is deprecated in favour
  of `remotePatterns`.
- **`minimumCacheTTL: 86400`** — the built-in image optimizer caches each
  transformed derivative in its on-disk cache for 24 h instead of the 60 s
  default.

### 1.2 The `sharp` dependency

`sharp` (v0.35.x, `@img/*` prebuilt binaries) is added as a production
dependency. Next.js uses it automatically for the Image Optimization API;
without it Next falls back to the slower built-in encoder and prints a
"sharp package is strongly recommended" warning. Sharp handles the AVIF/WebP
encode/decode and resizing. It installs cleanly in the `node:22-alpine`
Docker build via prebuilt musl binaries.

### 1.3 Components

- **`WatchCard`** (`frontend/src/components/WatchCard.tsx`): plain `<img>` →
  `<Image fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw">`.
  `sizes` tells the optimizer which width variants to serve per viewport and
  prevents 100vw over-fetching inside the 3/2/1-column grid. An optional
  `priority` prop is set for the **first card** only (`index === 0` in
  `frontend/src/app/page.tsx`), which emits a `<link rel="preload" as="image"
  fetchpriority="high">` for the LCP image while the rest stay
  `loading="lazy"`-eligible.
- **Watch detail** (`frontend/src/app/watches/[id]/page.tsx`): `<Image fill
  priority sizes="(min-width: 1024px) 40vw, 100vw">`. This is the page's LCP
  element, so it is preloaded with `priority` rather than lazily fetched.

`fill` is used with aspect-ratio containers so layout shift stays zero (same
as the previous `aspect-*` boxes). Remote URLs must match `remotePatterns`
above or the optimizer rejects them.

---

## 2. Static Asset Caching

Next.js already serves hashed build assets under `/_next/static/` with
`Cache-Control: public, max-age=31536000, immutable` (verified for the
self-hosted `.woff2` font files). That header cannot be overridden from config.

For non-hashed `public/` assets (logos, icons — currently none ship, but the
rule is future-proofing):

```js
headers: async () => [
  {
    source: '/:path*.{png,svg,jpg,jpeg,webp,avif,gif,ico}',
    headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
  },
],
```

Optimized image responses carry `Cache-Control: public, max-age=31536000,
must-revalidate` from Next's image pipeline, so repeat visits hit the HTTP
cache.

---

## 3. Compression & Minification

- **`compress: true`** — explicit; `next start`/custom servers gzip rendered
  content and static files. (Default is already true; the option is set
  explicitly for documentation.)
- **`reactStrictMode: true`** — double-rendering protection in dev; App Router
  defaults to this since 13.5.1.
- **`swcMinify` is intentionally NOT set.** SWC/Turbopack minification is the
  default in production builds in Next 14; the key was removed in Next 16, so
  setting it would be a no-op now and a removed-config warning after the
  Next 16 upgrade (PR #76).

---

## 4. Render-Blocking Font Reduction

Previously the app used the system font stack (no webfonts, so nothing
blocking). Adopted `next/font/google` Inter in `frontend/src/app/layout.tsx`:

```ts
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});
```

- **Self-hosted**: font files are downloaded at build time into
  `.next/static/media/` — zero runtime requests to Google, no third-party DNS,
  and the hashed files get immutable caching (section 2).
- **`display: 'swap'`**: text paints immediately with a fallback font and swaps
  in Inter — no FOIT, no render-blocking.
- **`subsets: ['latin']` + unicode-range**: the CSS emits per-subset
  `@font-face` rules so browsers download only the glyphs they need.
- **CSS variable** `--font-inter` is applied to `<body>` and referenced in
  `globals.css`, so Tailwind + plain CSS both inherit it.

**Preload-link caveat**: `next/font` emits `<link rel="preload" as="font">`
through React's `preloadFont`, which does not exist in React 18.3.1 — so on
Next 14 the preload tag is not emitted (verified in rendered HTML; the font
still loads via the stylesheet with `display: swap`). Preconnect hints are
also unnecessary because the fonts are same-origin (self-hosted). Font
`<link rel="preload">` tags will appear automatically once the Next 16 / React
19 upgrade (PR #76) lands.

---

## 5. Validation (Next.js 14.2.35 / React 18.3.1, current `develop`)

| Check | Result |
| --- | --- |
| `npm test` | 43/43 pass |
| `npx tsc --noEmit` | clean |
| `npm run lint` (`next lint`, ESLint 8) | 0 errors, 0 warnings |
| `npm run build` | success (static + dynamic routes) |
| SSR smoke (`next start` + live backend) | `/` 200, `/watches/:id` 200 |
| Image optimizer (AVIF accept header) | `200 image/avif`, ~46% smaller than JPEG |
| Optimized-image Cache-Control | `public, max-age=31536000, must-revalidate` |
| Hashed static asset Cache-Control | `public, max-age=31536000, immutable` |
| LCP image preload | `<link rel="preload" as="image" fetchpriority="high">` emitted |
| `docker compose build frontend` + container run | build OK; `/` 200, detail 200, AVIF 200 |

Also verified forward-compatible with Next.js 16.3.1 / React 19.2.8 (the
config options used are all valid there; `swcMinify` was deliberately avoided
for that reason).
