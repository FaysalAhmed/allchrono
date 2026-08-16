# 🎛️ Compact Topbar Dropdown Navigation

## Overview

To keep the header compact on all screen sizes, the top navigation groups its secondary links into a single **Menu** dropdown, matching the pattern used by modern marketplaces. Only the primary **Catalogue** link (plus the brand and auth actions) remains inline.

## Why

Previously the topbar rendered up to five links inline — Catalogue, My Purchases, Seller Console, Authenticator Console, and Admin Console — which crowded the header and caused the layout to become unbalanced, especially on smaller viewports. Grouping secondary/role-gated links behind one dropdown keeps the chrome minimal while preserving every destination.

## Implementation

### [`NavDropdown.tsx`](../../frontend/src/components/NavDropdown.tsx)

A generic, self-contained dropdown component:

- **State**: `open` boolean tracks whether the panel is visible.
- **Toggle**: the trigger `<button>` toggles `open` on click and exposes `aria-haspopup="menu"` / `aria-expanded` for screen readers.
- **Outside click**: a `mousedown` document listener closes the menu when the click target is outside the component's `containerRef`.
- **Escape**: a `keydown` document listener closes the menu on `Escape`.
- **Children as render-prop**: `children` is a function `(close) => ReactNode` so callers can close the menu after navigation.
- **Panel**: absolutely positioned below the trigger (`right-0 top-full`), rendered as `role="menu"`, with `z-20` so it layers above page content.

### [`Header.tsx`](../../frontend/src/components/Header.tsx)

- Keeps **Catalogue** inline.
- Builds `dropdownItems` from a role-filtered list:
  - `My Purchases` — always.
  - `Seller Console` — `!user || SELLER || ADMIN`.
  - `Authenticator Console` — `!user || AUTHENTICATOR || ADMIN`.
  - `Admin Console` — `ADMIN` only.
- Renders these as `<Link role="menuitem">` items inside `NavDropdown`, calling `close` on click so the menu collapses after navigation.
- [`AuthStatus.tsx`](../../frontend/src/components/AuthStatus.tsx) (Sign in / user chip) remains in the right of the header.

### Removed

[`AdminNavLink.tsx`](../../frontend/src/components/AdminNavLink.tsx) was deleted; its `ADMIN`-gate logic now lives inline in `Header.tsx` as an item of `dropdownItems`.

## Role Visibility (unchanged semantics)

The dropdown preserves the exact pre-existing visibility rules — only the presentation changed:

| Link | Anonymous | BUYER | SELLER | AUTHENTICATOR | ADMIN |
|------|-----------|-------|--------|---------------|-------|
| Catalogue | ✅ | ✅ | ✅ | ✅ | ✅ |
| My Purchases | ✅ | ✅ | ✅ | ✅ | ✅ |
| Seller Console | ✅ | ❌ | ✅ | ❌ | ✅ |
| Authenticator Console | ✅ | ❌ | ❌ | ✅ | ✅ |
| Admin Console | ❌ | ❌ | ❌ | ❌ | ✅ |

## Accessibility

- Trigger button announces its expanded state (`aria-expanded`).
- Panel has `role="menu"`; items have `role="menuitem"`.
- Closes on `Escape` and on outside click.
- Focus stays on the trigger after closing; the menu itself is keyboard-reachable via normal tab order.

## Verification

- `npm run lint` — clean.
- `npm test` — 43 tests / 6 suites pass.
- `npx tsc --noEmit` — no new type errors (only pre-existing ones in unrelated untracked files).

## Follow-up Ideas

- Convert to a fully keyboard-navigable menu (arrow keys + focus trap).
- Add an animation (fade/slide) on open using Tailwind transitions.
