'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AuthStatus } from './AuthStatus';
import AdminNavLink from './AdminNavLink';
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

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-semibold text-brand-600">
          AllChrono
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link
            href="/#catalogue"
            className="text-slate-600 transition-colors hover:text-brand-600"
          >
            Catalogue
          </Link>
          <Link
            href="/purchases"
            className="text-slate-600 transition-colors hover:text-brand-600"
          >
            My Purchases
          </Link>
          {(!user || isSeller) && (
            <Link
              href="/seller"
              className="text-slate-600 transition-colors hover:text-brand-600"
            >
              Seller Console
            </Link>
          )}
          {(!user || isAuthenticator) && (
            <Link
              href="/authenticator"
              className="text-slate-600 transition-colors hover:text-brand-600"
            >
              Authenticator Console
            </Link>
          )}
          <AdminNavLink />
          <AuthStatus />
        </nav>
      </div>
    </header>
  );
}
