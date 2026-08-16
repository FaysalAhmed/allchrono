# Frontend Architecture: RSC Boundaries, Data Fetching & Performance

> **Audience**: anyone reviewing or extending the AllChrono frontend, plus interview
> preparation. This document explains how the Next.js 14 App Router frontend draws the
> server/client component boundary, how it fetches data, how it mutates and invalidates
> state, how it stays SEO-correct on public pages, and the deliberate tradeoffs it makes
> on perceived performance for authenticated pages.

## 1. Overview

The frontend (`frontend/src/`) is Next.js 14.2.35 + React 18 + Tailwind, using the
**App Router** (`frontend/src/app/`). Server state is managed with **TanStack Query
(React Query v5)** and client auth/session state with **Zustand** (see
[`state-management-architecture.md`](../state-management-architecture.md)); the thin
`frontend/src/lib/api.ts` layer remains as the typed fetch wrapper. The UI is
deliberately split into two regimes:

| Regime | Pages | Rendering | Data source |
| :--- | :--- | :--- | :--- |
| **Public / SEO** | `/` catalogue, `/watches/[id]` detail | **Server components (RSC)** | Server-side `fetch` to `API_URL` |
| **Private / interactive** | `/checkout/[tradeId]`, `/seller/*`, `/purchases`, `/admin/*`, `/authenticator`, `/login` | **Client components** (`'use client'`) | TanStack Query hooks (`useTrades`, `useTrade`, …) with Bearer token from the Zustand auth store |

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

- Token + cached user profile live in a **Zustand store persisted to `localStorage`
  under `allchrono-auth`** (`store/auth-store.ts`), replacing the previous module-level
  variables and `window 'auth-change'` event bus.
- `api.request()` reads the token from the store, and `useMe` refreshes the user
  profile; on 401 the store is cleared.
- Consequence: private pages render a loading shell ("Checking session…") until the
  client hydrates; the server never verifies the token at page-render time. The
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

- **TanStack Query hooks** own all authenticated reads and writes
  (`hooks/use-trades.ts`, `hooks/use-watches.ts`, `hooks/use-auth.ts`). Each private
  page subscribes to the relevant query (e.g. `useTrade(tradeId)` in
  `app/checkout/[tradeId]/page.tsx`, `usePassport(serial)` in the seller/admin trade
  detail pages) and triggers mutations for state transitions.
- The `QueryClient` is created once per request in `providers.tsx`
  (`makeQueryClient()`) with `staleTime: 15s`, `refetchOnWindowFocus: false`, and
  `retry: 1` on queries / `retry: 0` on mutations.
- Queries are **enabled only while the auth store holds a token**, so unauthenticated
  visitors never fire authorized requests and tests can control them via
  `seedAuth()` (`test-utils.tsx`).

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

Mutations are **TanStack Query `useMutation` hooks**, and invalidation is automatic:

| Mutation | Hook | Cache invalidation |
| :--- | :--- | :--- |
| Login / logout | `useLogin`, `useLogout` (in `hooks/use-auth.ts`) | `useLogout` calls `queryClient.clear()` to avoid cross-session cache leaks |
| Create listing | `useCreateWatch` → `router.push('/seller?created=1')` | Public catalogue is `no-store`, so next request is fresh |
| Fund escrow | `useFundEscrow` (409 idempotency retry inside the hook) | `onFunded(trade)` callback updates the checkout page |
| Trade state actions (ship, dispute, release…) | `useSubmitForAuth`, `useMarkShipped`, `useRelease`, `useDispute`, … | `useTradeCacheUpdater()` = `setQueryData(['trade', id])` + `invalidateQueries(['trades'])` |

Notable patterns:

- **All trade mutations share `useTradeCacheUpdater()`** (`hooks/use-trades.ts`), so a
  successful transition immediately updates the focused trade detail and refetches
  list dashboards — no manual `setTrade(result)` wiring left in pages.
- **No `revalidatePath` / `revalidateTag` anywhere.** Invalidation is a non-issue on
  public pages because they are `no-store`/`force-dynamic` — they are re-fetched on
  every request. This trades server work for staleness-freedom.
- **Client-side idempotency is real.** `FundEscrowForm`/`useFundEscrow` persist an
  `Idempotency-Key` in `localStorage` per trade (`allchrono.idempotency.<tradeId>`),
  reuse it across retries, and **regenerate it on a 409**. This pairs with the
  backend's idempotent escrow funding (see
  [`idempotent-escrow-funding.md`](./idempotent-escrow-funding.md)).
- **"Optimistic UI" caveat**: the create-listing "optimistic UI"
  (`app/seller/list/new/page.tsx`) is a **status banner, not true optimistic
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
3. TanStack Query fires the query; the UI shows a loading state ("Checking
   session…", "Loading trades…", etc.).
4. Data arrives → real content renders.

Honest positives in the codebase:

- The auth gate is **synchronous** (Zustand store rehydrated from `localStorage`), so
  the loading shell is brief.
- TanStack Query **deduplicates and caches** fetches (`staleTime: 15s`), so
  navigating list → detail does not re-request data it already has.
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

## 7. Key Files

| Concern | File |
| :--- | :--- |
| Fetch layer + token/idempotency storage | `frontend/src/lib/api.ts` |
| Auth + session client state (Zustand, persisted) | `frontend/src/store/auth-store.ts` |
| QueryClient provider wiring | `frontend/src/providers.tsx`, `frontend/src/app/layout.tsx` |
| Query/mutation hooks | `frontend/src/hooks/use-auth.ts`, `use-trades.ts`, `use-watches.ts` |
| Public catalogue (RSC) | `frontend/src/app/page.tsx` |
| Public watch detail (RSC + `generateMetadata`) | `frontend/src/app/watches/[id]/page.tsx` |
| Checkout (client, idempotent funding) | `frontend/src/app/checkout/[tradeId]/page.tsx`, `frontend/src/components/FundEscrowForm.tsx` |
| Auth gate (client) | `frontend/src/components/RequireAuth.tsx`, `RequireRole.tsx` |
| Multi-step listing + "optimistic" banner | `frontend/src/app/seller/list/new/page.tsx` |

---

*Related docs: [idempotent-escrow-funding.md](./idempotent-escrow-funding.md),
[human-readable-watch-urls.md](../human-readable-watch-urls.md),
[project-overview.md](../project-overview.md).*
