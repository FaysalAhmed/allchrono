# Uniform Layout for Authenticated Private Pages (issue #68)

Every authenticated private console page and detail view now shares one
container shell below the sticky header bar:

```
py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8
```

`py-10` provides a consistent top margin below the header; `max-w-7xl mx-auto`
caps and centers the content; the `px-*` scale keeps comfortable side padding
from mobile to desktop.

## 1. Single source of truth

The class string lives in one constant:

`frontend/src/lib/layout.ts`

```ts
export const PAGE_CONTAINER_CLASS =
  'py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8';
```

All eight pages reference the constant via
`className={`space-y-8 ${PAGE_CONTAINER_CLASS}`}` (or the raw constant when the
page root has no other layout classes). No page hard-codes the string, so the
shell can be tuned in one place.

## 2. Pages covered

| Route | File | Root wrapper |
|---|---|---|
| `/seller` | `frontend/src/app/seller/SellerDashboard.tsx` | `space-y-8` + container |
| `/authenticator` | `frontend/src/app/authenticator/page.tsx` | `space-y-8` + container |
| `/admin` | `frontend/src/app/admin/AdminDashboard.tsx` | `space-y-8` + container |
| `/purchases` | `frontend/src/app/purchases/page.tsx` | `space-y-8` + container (was `max-w-5xl`) |
| `/checkout/[tradeId]` | `frontend/src/app/checkout/[tradeId]/page.tsx` | loading/error/main states wrapped |
| `/seller/list/new` | `frontend/src/app/seller/list/new/page.tsx` | container (was `max-w-2xl`) |
| `/seller/trades/[id]` | `frontend/src/app/seller/trades/[id]/page.tsx` | `space-y-8` + container (was `max-w-4xl`) |
| `/admin/trades/[id]` | `frontend/src/app/admin/trades/[id]/page.tsx` | `space-y-8` + container (was `max-w-4xl`) |

Loading, error, and "not found" states that render as full pages (checkout,
both trade details) are wrapped in the same container so the top margin is
uniform during every phase of the page lifecycle.

## 3. Tests

`frontend/src/app/authenticated-pages-layout.spec.tsx` renders every page with
mocked `next/navigation` and `@/lib/api` (auth stubbed, API calls left pending
so each page stays in a deterministic state), then asserts the rendered DOM
contains the exact `PAGE_CONTAINER_CLASS`. A final test pins the constant to
the literal string from the issue.

Mock notes:
- `useRouter` returns a stable object (a fresh object per render would retrigger
  `RequireAuth`'s `checkAuth` effect and hit React's max-update-depth guard).
- `jest.mock('../lib/api')` uses a relative path — `@/` aliases are not
  resolved by `jest.requireActual` inside hoisted mock factories.

## 4. Verification

- `npm test`: 52 tests pass (7 suites) including the 9 new layout tests.
- `npm run lint`: no warnings or errors.
- `npx next build`: production build passes.
- Live smoke test on an isolated stack (separate `-p` project, distinct free
  ports): `/seller`, `/admin`, `/purchases`, `/checkout/:id`, and both trade
  detail pages render with the uniform shell; stack torn down with `down -v`.

## 5. Supporting change

`AGENTS.md` now mandates **Isolated Docker Compose Runs** (separate `-p`
project name, a different free port per container via
`docker-compose.isolated.yml`, and mandatory `down -v` teardown) — see the
rule section and `docs/README.md`.
