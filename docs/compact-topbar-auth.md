# Compact Navigation Bar Authentication Visibility

## Overview

Issue: Ensure the compact `Menu` dropdown navigation bar component is only rendered when an authenticated user is signed into the platform.

## Behavior

- **Anonymous / Unauthenticated Visitor (`user === null`)**:
  - Topbar displays: Brand Logo, Quick Search Bar, `Catalogue` link, and `Sign in` button.
  - The `Menu` dropdown is **hidden**.

- **Authenticated User (`user !== null`)**:
  - Topbar displays: Brand Logo, Quick Search Bar, `Catalogue` link, `Menu` dropdown (containing role-scoped items: *My Purchases* [BUYER/ADMIN], *Seller Console* [SELLER/ADMIN], *Authenticator Console* [AUTHENTICATOR/ADMIN], *Admin Console* [ADMIN]), and User Profile Badge + `Sign out` CTA.

## Role-Scoped Menu Items

| Item | Required Role(s) |
| --- | --- |
| **My Purchases** | `BUYER` or `ADMIN` |
| **Seller Console** | `SELLER` or `ADMIN` |
| **Authenticator Console** | `AUTHENTICATOR` or `ADMIN` |
| **Admin Console** | `ADMIN` |

## Implementation Details

In `frontend/src/components/Header.tsx`:

```tsx
const roles = user?.roles ?? [];
const isBuyer = roles.includes('BUYER') || roles.includes('ADMIN');
const isSeller = roles.includes('SELLER') || roles.includes('ADMIN');
const isAuthenticator = roles.includes('AUTHENTICATOR') || roles.includes('ADMIN');
const isAdmin = roles.includes('ADMIN');

const dropdownItems = [
  { href: '/purchases', label: 'My Purchases', show: !!user && isBuyer },
  { href: '/seller', label: 'Seller Console', show: !!user && isSeller },
  { href: '/authenticator', label: 'Authenticator Console', show: !!user && isAuthenticator },
  { href: '/admin', label: 'Admin Console', show: !!user && isAdmin },
].filter((item) => item.show);
```
