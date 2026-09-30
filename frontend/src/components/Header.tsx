'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthStatus } from './AuthStatus';
import NavDropdown from './NavDropdown';
import { getAuthUser, onAuthChange, AuthUser } from '@/lib/api';

function HeaderSearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
  }, [searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?q=${encodeURIComponent(searchQuery.trim())}#catalogue`);
    } else {
      router.push('/#catalogue');
    }
  };

  return (
    <form onSubmit={handleSearchSubmit} className="hidden lg:flex flex-1 max-w-md relative">
      <input
        type="text"
        placeholder="Search Rolex, Patek Philippe, Audemars Piguet, Ref #..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="w-full rounded border border-[#EAEAEA] bg-white py-2.5 pl-10 pr-10 text-sm text-brand-ink placeholder-slate-400 transition-all focus:border-brand-emerald-deep focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-emerald-deep"
      />
      <svg
        className="absolute left-3.5 top-3 h-4 w-4 text-slate-400"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      {searchQuery && (
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            router.push('/#catalogue');
          }}
          className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600"
        >
          ✕
        </button>
      )}
    </form>
  );
}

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

  return (
    <header className="sticky top-0 z-50 shadow-md">
      {/* Top AllChrono Announcement Bar */}
      <div className="bg-brand-emerald-deep px-4 py-2 text-xs text-slate-300 border-b border-emerald-900/60">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-gold animate-pulse"></span>
              <strong className="text-brand-ivory font-medium font-sans">AllChrono Execution Layer:</strong>
              <span className="text-brand-gold font-medium">Cryptographically Secured & Escrow Protected</span>
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="text-brand-gold font-medium flex items-center gap-1.5">
              <svg className="h-3.5 w-3.5 text-brand-gold" fill="currentColor" viewBox="0 0 256 256">
                <path d="M208,40H48A16,16,0,0,0,32,56V200a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V56A16,16,0,0,0,208,40Zm-8,144H56V72H200V184Z"></path>
              </svg>
              Fixed 7% Commission Guarantee
            </span>
          </div>
        </div>
      </div>

      {/* Main Luxury Navigation Bar */}
      <div className="border-b border-[#EAEAEA] bg-brand-paper">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <Image
              src="/logo/log-only-deep-green.svg"
              alt="AllChrono mark"
              width={40}
              height={40}
              priority
              className="h-10 w-auto transition-transform group-hover:scale-105"
            />
            <Image
              src="/logo/name-only-deep-green.svg"
              alt="AllChrono"
              width={140}
              height={22}
              priority
              className="h-5 w-auto"
            />
          </Link>

          {/* Quick Search Bar wrapped in Suspense */}
          <Suspense fallback={
            <div className="hidden lg:flex flex-1 max-w-md h-10 bg-white rounded border border-[#EAEAEA] animate-pulse" />
          }>
            <HeaderSearchBar />
          </Suspense>

          {/* Nav Links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <Link
              href="/"
              className="text-brand-ink transition-colors hover:text-brand-emerald-deep font-medium"
            >
              Catalogue
            </Link>
            <Link
              href="/dealers"
              className="text-brand-ink transition-colors hover:text-brand-emerald-deep font-medium"
            >
              Dealers
            </Link>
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
                        className="block px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-brand-emerald-deep"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </>
                )}
              </NavDropdown>
            )}
            <AuthStatus />
          </nav>
        </div>
      </div>
    </header>
  );
}
