'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AuthStatus } from './AuthStatus';
import HeaderMenu, { HeaderMenuItem } from './HeaderMenu';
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
  const isAuthenticator =
    roles.includes('AUTHENTICATOR') || roles.includes('ADMIN');
  const isAdmin = roles.includes('ADMIN');

  const menuItems: HeaderMenuItem[] = [
    { href: '/purchases', label: 'My Purchases' },
  ];
  if (!user || isSeller) {
    menuItems.push({ href: '/seller', label: 'Seller Console' });
  }
  if (!user || isAuthenticator) {
    menuItems.push({ href: '/authenticator', label: 'Authenticator Console' });
  }
  if (isAdmin) {
    menuItems.push({ href: '/admin', label: 'Admin Console' });
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-semibold text-brand-600">
          AllChrono
        </Link>
        <nav className="flex items-center gap-4 text-sm sm:gap-6">
          <Link
            href="/"
            className="text-slate-600 transition-colors hover:text-brand-600"
          >
            Catalogue
          </Link>
          <HeaderMenu items={menuItems} />
          <AuthStatus />
        </nav>
      </div>
    </header>
  );
}
