# Catalogue Auto-Scroll UX (issue #63)

## Problem

When a user navigated the catalogue — moving between pages, applying a `status`
filter via the URL, or clicking the **Catalogue** link in the header — the
browser loaded `/` and reset the scroll position to the very top of the page.
On a long catalogue the user had to manually scroll back down to the watch grid
every time, which made browsing feel jarring.

## Fix

The catalogue grid is now the scroll target `#catalogue` on the homepage, and
every catalogue navigation carries a `#catalogue` hash so the browser focuses
the grid instead of the top of the page.

### Changes

- **`frontend/src/app/page.tsx`**
  - The root container of the catalogue page is now
    `<div id="catalogue" className="scroll-mt-24">`.
    - `id="catalogue"` gives the section a stable anchor target.
    - `scroll-mt-24` (`scroll-margin-top: 6rem`) reserves headroom below the
      4rem-tall header so the grid isn't hidden under it when the browser
      scrolls the anchor into view.
  - `paginationHref(targetPage)` now appends `#catalogue` to every generated
    URL, e.g. `/?page=2&status=AVAILABLE#catalogue`. This covers **Previous** /
    **Next** pagination and any future navigation that reuses `paginationHref`
    (e.g. status-filtered URLs that go through the same helper).
- **`frontend/src/components/Header.tsx`**
  - The **Catalogue** nav link now points to `/#catalogue` instead of `/`, so
    clicking it from another page lands on the watch grid.
- **`frontend/src/app/globals.css`**
  - `html { scroll-behavior: smooth; }` makes all anchor scrolling (including
    the `#catalogue` jumps) animated rather than abrupt.

### How the pieces work together

1. A user clicks **Next** (a `next/link` with an `href` ending in `#catalogue`).
2. Next.js App Router performs a client-side navigation to the new URL.
3. The browser resolves the hash to the element with `id="catalogue"` and
   smooth-scrolls it into view.
4. `scroll-mt-24` offsets the scroll so the grid sits just below the header
   rather than being clipped by it.

The same mechanism covers every entry point the issue listed that exists in the
current UI (pagination + header link). Brand filter pills, status tabs and a
header search bar are not present in the codebase yet; when they are added,
pointing their `href`s at `#catalogue` (or reusing `paginationHref`) will get
the identical behavior for free.

## Scope decision

Issue #63 originally described additional catalogue UI (hero banner, brand
filter pills, status tabs, header search). None of those exist in the current
codebase, and `GET /watches` does not support brand or text-search query
parameters. Per discussion, this change implements the anchor + auto-scroll
behavior for the UI that exists today; the richer catalogue UI is tracked
separately.

## Verification

- `npm test` — 6 suites / 43 tests pass.
- `npm run lint` — no warnings or errors.
- `npx next build` — production build succeeds.
- Manual check: pagination links resolve to `#catalogue`, header link is
  `/#catalogue`, and the catalogue grid keeps `scroll-mt-24` clearance.
