# Compact Topbar Navigation with Dropdown Menu (issue #69)

The topbar previously rendered up to five inline links (**Catalogue**, **My
Purchases**, **Seller Console**, **Authenticator Console**, **Admin Console**),
crowding the header on smaller screens. The header is now compact: brand +
**Catalogue** stay inline, and all secondary/console links live behind a single
**Menu** dropdown.

## 1. Layout

```
[AllChrono]  Catalogue        [☰ Menu ▾]  [Sign in | user chip]
```

- **AllChrono** — brand, links home.
- **Catalogue** — the only primary inline nav link, kept visible per the issue.
- **Menu** — dropdown holding every secondary link:
  - **My Purchases** (always shown, matches previous behavior),
  - **Seller Console** (guests + SELLER/ADMIN),
  - **Authenticator Console** (guests + AUTHENTICATOR/ADMIN),
  - **Admin Console** (ADMIN only).
- **AuthStatus** — Sign in / user chip (unchanged logic; the "Signed in as…"
  text is now `hidden sm:inline` and the roles suffix `hidden md:inline` so a
  signed-in chip stays compact on mobile).

## 2. Components

### `frontend/src/components/HeaderMenu.tsx` (new)
A self-contained dropdown:
- Renders `null` when given an empty item list (no orphan button).
- Toggle button with `aria-haspopup="menu"` and a reactive `aria-expanded`.
- Menu container with `role="menu"` and `role="menuitem"` links.
- Closes on:
  - toggle click,
  - an outside `mousedown`/`touchstart` (pointer listeners guard via a
    `ref`-based containment check),
  - `Escape` (`keydown` listener),
  - selecting a menu item (the link's `onClick`).
- Styling follows the existing conventions (`text-slate-600`,
  `hover:text-brand-600`, Tailwind).

### `frontend/src/components/Header.tsx` (reworked)
- Keeps the `getAuthUser()` + `onAuthChange` session sync.
- Computes role flags (`isSeller`, `isAuthenticator`, `isAdmin`) and builds the
  ordered `HeaderMenuItem[]` list passed to `HeaderMenu`. All role-gating logic
  is centralized here (a signed-out guest still sees the guest console links,
  preserving the original anonymous navigation behaviour).

### `frontend/src/components/AdminNavLink.tsx` (deleted)
Admin gating moved into `Header`; the component is no longer needed.

## 3. Accessibility

- The trigger exposes `aria-haspopup="menu"` and `aria-expanded`.
- Menu items expose `role="menuitem"`.
- Dismissible via outside click and `Escape`.
- Icon glyphs use `aria-hidden="true"`; the button's accessible name is "Menu".

## 4. Tests

`frontend/src/components/Header.spec.tsx` (10 tests):
- Brand + **Catalogue** inline; no console links inline.
- Guest menu contents (all three guest links, no Admin).
- Role-gated menus for SELLER, ADMIN, and BUYER (buyer sees only
  My Purchases).
- Toggle open/close with `aria-expanded` reflection.
- Closes on `Escape`, outside click, and item selection.

Signed-in cases seed `allchrono.token` + `allchrono_user` in localStorage,
`jest.spyOn(api, 'getMe')` resolves the profile, and `next/navigation` is
mocked for `AuthStatus`.

## 5. Verification

- `npm test`: 53 tests pass (7 suites), including the 10 new header tests.
- `npm run lint`: no warnings or errors.
- `npx next build`: production build passes.
- Live smoke test on an isolated stack (separate `-p` project, distinct free
  ports): `/` SSRs brand + Catalogue + Menu button with no inline console
  links; stack torn down with `down -v`.
