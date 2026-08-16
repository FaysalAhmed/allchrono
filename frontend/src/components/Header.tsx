'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AuthStatus } from './AuthStatus';
import NavDropdown from './NavDropdown';
import { getAuthUser, onAuthChange, AuthUser } from '@/lib/api';

export default function Header() {
  const [user, setUser] = useState<AuthUser | null>(null);

  const syncUser = useCallback(() => {
    setUser(getAuthUser());
  }, []);

  useEffect(() => {
    syncUser();
    return onAuthChange(syncUser);
  }, [syncUser]);

  const roles = user?.roles ?? [];
  const isSeller = roles.includes('SELLER') || roles.includes('ADMIN');
  const isAuthenticator = roles.includes('AUTHENTICATOR') || roles.includes('ADMIN');
  const isAdmin = roles.includes('ADMIN');

  const dropdownItems = [
    { href: '/purchases', label: 'My Purchases', show: true },
    { href: '/seller', label: 'Seller Console', show: !user || isSeller },
    { href: '/authenticator', label: 'Authenticator Console', show: !user || isAuthenticator },
    { href: '/admin', label: 'Admin Console', show: isAdmin },
  ].filter((item) => item.show);

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-semibold text-brand-600">
          AllChrono
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link
            href="/"
            className="text-slate-600 transition-colors hover:text-brand-600"
          >
            Catalogue
          </Link>
          <NavDropdown label="Menu">
            {(close) => (
              <>
                {dropdownItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    onClick={close}
                    className="block px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-brand-600"
                  >
                    {item.label}
                  </Link>
                ))}
              </>
            )}
          </NavDropdown>
          <AuthStatus />
        </nav>
      </div>
    </header>
  );
}
