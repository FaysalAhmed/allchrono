# Compact Navigation Bar Authentication Visibility

## Overview

Issue: Ensure the compact `Menu` dropdown navigation bar component is only rendered when an authenticated user is signed into the platform.

## Behavior

- **Anonymous / Unauthenticated Visitor (`user === null`)**:
  - Topbar displays: Brand Logo, Quick Search Bar, `Catalogue` link, and `Sign in` button.
  - The `Menu` dropdown is **hidden**.

- **Authenticated User (`user !== null`)**:
  - Topbar displays: Brand Logo, Quick Search Bar, `Catalogue` link, `Menu` dropdown (containing role-scoped items: *My Purchases*, *Seller Console*, *Authenticator Console*, *Admin Console*), and User Profile Badge + `Sign out` CTA.

## Implementation Details

In `frontend/src/components/Header.tsx`:

```tsx
{user && dropdownItems.length > 0 && (
  <NavDropdown label="Menu">
    {(close) => (
      <>
        {dropdownItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            role="menuitem"
            onClick={close}
          >
            {item.label}
          </Link>
        ))}
      </>
    )}
  </NavDropdown>
)}
```
