# 🛡️ Frontend Role-Based Access Control (RBAC) & Console Routing

## Overview

To prevent unauthorized access between user roles (e.g. a `BUYER` accessing the `SELLER` or `AUTHENTICATOR` console), the frontend implements two-layer Role-Based Access Control (RBAC):

1. **Route Guard Layer**: [`RequireAuth`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/RequireAuth.tsx) component supporting `allowedRoles?: string[]`.
2. **Navigation Bar Layer**: Dynamic [`Header`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/Header.tsx) component filtering console links based on JWT user roles.

---

## 1. Route Guard Implementation ([`RequireAuth.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/RequireAuth.tsx))

When a route wrapped in `<RequireAuth allowedRoles={['SELLER', 'ADMIN']}>` is accessed:

1. **Authentication Check**: Verifies that a valid JWT token exists (`getAuthToken()`). If missing, redirects to `/login`.
2. **Role Verification**: Retrieves the authenticated user (`getAuthUser()`) and evaluates `user.roles` against `allowedRoles`.
3. **Access Restricted UI**: If the user lacks the required role (e.g. a `BUYER` accessing `/seller`), `RequireAuth` blocks access to children components and renders a friendly "Access Restricted" banner:
   - Displays current user name and active roles.
   - Provides clear Call-to-Actions (CTAs) to return to the watch catalogue or sign in with a different account.

---

## 2. Dynamic Navigation Links ([`Header.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/Header.tsx))

The header navigation bar subscribes to authentication changes via `onAuthChange`. To keep the topbar compact, secondary links are grouped under a single **Menu** dropdown ([`NavDropdown.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/NavDropdown.tsx)) while the primary **Catalogue** link stays visible inline:

- **Catalogue (`/`)**: Always visible inline (all users).
- **Menu dropdown** containing (filtered by role):
  - **My Purchases (`/purchases`)**: Visible to all users.
  - **Seller Console (`/seller`)**: Visible to users with `SELLER` or `ADMIN` roles (or unauthenticated visitors). Hidden when signed in as a `BUYER`.
  - **Authenticator Console (`/authenticator`)**: Visible to users with `AUTHENTICATOR` or `ADMIN` roles. Hidden when signed in as a `BUYER` or `SELLER`.
  - **Admin Console (`/admin`)**: Visible exclusively to users with `ADMIN` role.

The dropdown closes on outside click, on `Escape`, and on link selection. See [`compact-topbar-dropdown.md`](compact-topbar-dropdown.md) for the full implementation walkthrough.
