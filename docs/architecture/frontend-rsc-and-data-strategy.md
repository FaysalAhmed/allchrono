# Frontend Architecture: RSC Boundaries, Data Fetching & Performance

> **Audience**: anyone reviewing or extending the AllChrono frontend, plus interview
> preparation. This document explains how the Next.js 16 App Router frontend draws the
> server/client component boundary, how it fetches data, how it mutates and invalidates
> state, how it stays SEO-correct on public pages, and the deliberate tradeoffs it makes
> on perceived performance for authenticated pages.

## 1. Overview

The frontend (`frontend/src/`) is Next.js 16 + React 19 + Tailwind, using the
**App Router** (`frontend/src/app/`). There is no SWR / React Query / Redux — data
fetching and "cache" management are hand-rolled in `frontend/src/lib/api.ts`. The UI
is deliberately split into two regimes:

| Regime | Pages | Rendering | Data source |
| :--- | :--- | :--- | :--- |
| **Public / SEO** | `/` catalogue, `/watches/[id]` detail | **Server components (RSC)** | Server-side `fetch` to `API_URL` |
| **Private / interactive** | `/checkout/[tradeId]`, `/seller/*`, `/purchases`, `/admin/*`, `/authenticator`, `/login` | **Client components** (`'use client'`) | Client-side `useEffect` fetch with Bearer token |

---

## 2. RSC vs Client Boundaries

The boundary rule is simple and consistent: **public pages are server components,
anything that is private or interactive is a client component.**

- **Server components**: `/` (`app/page.tsx:19`) and `/watches/[id]`
  (`app/watches/[id]/page.tsx:29`) are `async function` pages with no `'use client'`.
  They `await api.listWatches()` / `api.getWatch()` directly on the server and render
  full HTML — exactly what crawlers and the first paint need.
- **Client islands inside RSC**: `BuyButton` (`components/BuyButton.tsx`) is a
  `'use client'` component embedded in the server-rendered watch detail page. It
  handles "Buy" → navigates to `/checkout/:id`, or to `/login?next=...` when no token.
- **Private pages are fully client-rendered**: the page component, not just a leaf
  widget, is `'use client'`. Each gates itself with `RequireAuth` /
  `RequireRole` (`components/RequireAuth.tsx:10`), which is a **client-side presence
  check**: it reads the JWT from `localStorage` synchronously (no network round-trip
  for the gate itself) and `router.replace('/login')` if missing.

### 2.1 The auth stance worth discussing

Authentication is deliberately **client-side token presence**, not a server session:

- Token + cached user profile live in `localStorage`, mirrored by module-level
  variables in `lib/api.ts:172`.
- `setAuthToken()` / `setAuthUser()` dispatch a `window` `auth-change` event so
  listeners (`AuthStatus`, `RequireAuth`) re-evaluate on login/logout.
- Consequence: private pages render a loading shell ("Checking session…") until the
  client effect runs; the server never verifies the token at page-render time. The
  backend still enforces authorization per-request via `RolesGuard` — the client gate
  is UX, the server guard is security.

---

## 3. Data-Fetching Strategy

### 3.1 Server-side (public pages)

- Public pages call `api.*` **inside the async server component**, which performs a
  `fetch` with `cache: 'no-store'` (`lib/api.ts:283`) — every request is fresh.
- `/watches/[id]` additionally declares `export const dynamic = 'force-dynamic'`
  (`app/watches/[id]/page.tsx:7`), opting out of any static caching.
- **No ISR / no fetch cache**: catalogue data and watch details are always current,
  which matters because watch status flips between `AVAILABLE` / `IN_TRADE` / `SOLD`
  as trades progress.

### 3.2 Client-side (private pages)

- Hand-rolled `useEffect + useState + useCallback` fetching. Each private page owns a
  local "load" function (e.g. `loadTrade` in `app/checkout/[tradeId]/page.tsx:18`,
  `fetchTradeDetails` in `app/seller/trades/[id]/page.tsx:37`).
- Loading, error, and success are three explicit states rendered by each page; there
  is no shared data layer or request deduplication.

### 3.3 The environment seam

`lib/api.ts:165` picks the base URL by runtime:

```ts
const API_URL =
  typeof window === 'undefined'
    ? process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
    : process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
```

- Server-side (RSC) fetches hit `API_URL` → the compose-internal backend hostname
  (`http://backend:3001`).
- Client-side fetches use `NEXT_PUBLIC_API_URL` → the host-published port
  (`http://localhost:3001`).

This is the single deliberate infrastructure seam; everything else in the client is
infra-agnostic.

### 3.4 Known cost

`/watches/[id]` calls `api.getWatch()` **twice per request**: once in
`generateMetadata` and once in the page component. With no fetch memoization this is
two backend round-trips. Cheap at this scale; a `cache()`-wrapped fetch or React
`cache()` around the loader would remove the duplicate.

---

## 4. Mutation & Cache Invalidation

There is **no client-side cache** (no SWR/React Query), so "invalidation" is manual
and mutation responses drive UI updates directly:

| Mutation | Client flow | Invalidation |
| :--- | :--- | :--- |
| Login / logout | `api.login` then store token/user (`LoginForm.tsx:24`) | `router.refresh()` re-renders server components |
| Create listing | `api.createWatch` → `router.push('/seller?created=1')` | Public catalogue is `no-store`, so next request is fresh |
| Fund escrow | `FundEscrowForm` → `onFunded(trade)` callback | Checkout page does `setTrade(result)` (optimistic) |
| Trade state actions (ship, dispute, release…) | `api.*` → `setTrade(result)` | Seller/purchases pages re-fetch on the action or on mount |

Notable patterns:

- **No `revalidatePath` / `revalidateTag` anywhere.** Invalidation is a non-issue on
  public pages because they are `no-store`/`force-dynamic` — they are re-fetched on
  every request. This trades server work for staleness-freedom.
- **Client-side idempotency is real.** `FundEscrowForm.tsx:40` persists an
  `Idempotency-Key` in `localStorage` per trade (`allchrono.idempotency.<tradeId>`),
  reuses it across retries, and **regenerates it on a 409** (`FundEscrowForm.tsx:50`).
  This pairs with the backend's idempotent escrow funding (see
  [`idempotent-escrow-funding.md`](./idempotent-escrow-funding.md)).
- **"Optimistic UI" caveat**: the create-listing "optimistic UI"
  (`app/seller/list/new/page.tsx:75`) is a **status banner, not true optimistic
  update** — it shows a "submitted" message before the request resolves and performs
  explicit rollback on error. It does not optimistically render the would-be new
  state. Correct for a take-home, but be precise about the term in interviews.

---

## 5. SEO-Correctness on Public Pages

The foundation is correct:

- Root layout exports `metadata` with a title **template** `%s | AllChrono`
  (`app/layout.tsx:6`) plus a site-wide description.
- `/` exports static `metadata` (title `Catalogue`, tailored description).
- `/watches/[id]` exports **`generateMetadata` that server-fetches the watch**
  (`app/watches/[id]/page.tsx:14`) and produces a real title/description like
  `"Rolex Submariner — ref 126610LN, MINT condition. Verified with a service passport
  on AllChrono."`
- Public pages are server-rendered HTML, so all content (prices, brand, model,
  passport history) is in the initial payload and crawlable.

Known gaps (be ready to discuss):

- No `sitemap.ts` / `robots.ts`.
- No OpenGraph / Twitter card tags (sharing previews are plain).
- Plain `<img>` is used instead of `next/image` (with an eslint-disable comment) —
  no automatic optimization / layout shift prevention.
- Human-readable slugs are generated and dual-resolvable by the backend
  (`docs/human-readable-watch-urls.md`), but the frontend route stays
  `/watches/[id]`, so URLs are UUID-based by default.

---

## 6. Perceived Performance on Private Pages

Private pages make a **deliberate tradeoff**: SPA-style rendering for simplicity and
correctness, at the cost of perceived performance.

What actually happens on navigation to, say, `/seller/trades/[id]`:

1. Server sends a minimal HTML shell + JS.
2. `'use client'` page mounts, `RequireAuth` checks the token synchronously.
3. `useEffect` fires the client fetch; the UI shows a loading state ("Checking
   session…", "Loading trades…", etc.).
4. Data arrives → real content renders.

Honest positives in the codebase:

- The auth gate is **synchronous** (localStorage), so the loading shell is brief.
- `Suspense` wraps the seller dashboard (`app/seller/page.tsx`) to defer its child
  render.
- Countdown widgets (`SlaCountdown`, `DisputeCountdown`) are **client-only islands** —
  they stay interactive and are rendered inside whatever tree hosts them.
- Error and rollback states are explicit everywhere, so a failed fetch never looks
  like a hang.

Gaps vs. an "optimized" SPA (all deliberate):

- No skeletons — a blank/loading text block until data arrives.
- No parallel data fetching (passport + trade are fetched sequentially in the seller
  trade detail page).
- No route-level code-splitting via `next/dynamic`.
- No prefetching of trade detail from list views.

Interview framing: **public pages optimize for SEO + first paint (RSC), private pages
optimize for implementation clarity and explicit state handling (SPA-style client
components).** The tradeoff is a scope decision, not an oversight.

---

## 7. Next.js 16 Upgrade Notes (issue #61)

Upgraded from **Next.js 14.2.35 + React 18** to **Next.js 16.3.1 + React 19**.
Breaking changes that required code changes:

1. **Async `params` / `searchParams`** (Next.js 15+):
   - Server pages and `generateMetadata` now receive `Promise<{...}>` props and must
     `await` them: `app/page.tsx`, `app/login/page.tsx`,
     `app/watches/[id]/page.tsx`.
   - Client page components cannot `await` params (no hooks after `await`), so they
     switched from the `params` prop to `useParams()` from `next/navigation`:
     `app/checkout/[tradeId]/page.tsx`, `app/seller/trades/[id]/page.tsx`,
     `app/admin/trades/[id]/page.tsx`.
   - `useSearchParams()` in `app/seller/page.tsx` was already wrapped in
     `Suspense`, which Next 15+ requires.

2. **Turbopack is the default bundler** for `next build`/`next dev`. No webpack
   customisation existed, so the build works as-is; Next auto-migrated
   `tsconfig.json` (`jsx: react-jsx`, `target: ES2017`, added
   `.next/dev/types/**/*.ts`).

3. **`next lint` was removed** — linting now runs ESLint 9 directly via the flat
   config `eslint.config.mjs` (`eslint-config-next/core-web-vitals` +
   `eslint-config-next/typescript`), replacing `.eslintrc.json`. The npm script is
   now `"lint": "eslint ."`.

4. **New React Compiler lint rule `react-hooks/set-state-in-effect`** (error by
   default in eslint-config-next 16) flags the legacy fetch-on-mount
   (`useEffect` + `setState`) pattern used by the pre-refactor pages. These
   components are being rewritten onto TanStack Query + Zustand (PR #73), so the
   rule is scoped to `warn` here with a comment in `eslint.config.mjs`. One
   genuine issue (`window.location.href` in `RequireAuth.tsx`) was fixed to
   `router.replace('/login')`.

5. **Runtime compatibility**:
   - `@testing-library/react` bumped to v16 (React 19 support); jest 29 and the
     existing suites pass unchanged.
   - Frontend Docker image bumped from `node:20-alpine` to `node:22-alpine`
     (Node 20 reached EOL; Next 16 requires ≥ 20.9). Duplicated `COPY` blocks in
     the Dockerfile were removed.
   - `npm audit` is clean after `npm audit fix` (nanoid bump).

---

## 8. Key Files

| Concern | File |
| :--- | :--- |
| Fetch layer + token/idempotency storage | `frontend/src/lib/api.ts` |
| Public catalogue (RSC) | `frontend/src/app/page.tsx` |
| Public watch detail (RSC + `generateMetadata`) | `frontend/src/app/watches/[id]/page.tsx` |
| Checkout (client, idempotent funding) | `frontend/src/app/checkout/[tradeId]/page.tsx`, `frontend/src/components/FundEscrowForm.tsx` |
| Auth gate (client) | `frontend/src/components/RequireAuth.tsx`, `RequireRole.tsx` |
| Multi-step listing + "optimistic" banner | `frontend/src/app/seller/list/new/page.tsx` |

---

*Related docs: [idempotent-escrow-funding.md](./idempotent-escrow-funding.md),
[human-readable-watch-urls.md](../human-readable-watch-urls.md),
[project-overview.md](../project-overview.md).*
