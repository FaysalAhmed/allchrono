'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthStatus } from './AuthStatus';
import AdminNavLink from './AdminNavLink';
import { getAuthUser, onAuthChange, AuthUser } from '@/lib/api';

export default function Header() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

  const syncUser = useCallback(() => {
    setUser(getAuthUser());
  }, []);

  useEffect(() => {
    syncUser();
    return onAuthChange(syncUser);
  }, [syncUser]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push('/');
    }
  };

  const roles = user?.roles ?? [];
  const isSeller = roles.includes('SELLER') || roles.includes('ADMIN');
  const isAuthenticator = roles.includes('AUTHENTICATOR') || roles.includes('ADMIN');

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthStatus } from './AuthStatus';
import AdminNavLink from './AdminNavLink';
import { getAuthUser, onAuthChange, AuthUser } from '@/lib/api';

export default function Header() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

  const syncUser = useCallback(() => {
    setUser(getAuthUser());
  }, []);

  useEffect(() => {
    syncUser();
    return onAuthChange(syncUser);
  }, [syncUser]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push('/');
    }
  };

  const roles = user?.roles ?? [];
  const isSeller = roles.includes('SELLER') || roles.includes('ADMIN');
  const isAuthenticator = roles.includes('AUTHENTICATOR') || roles.includes('ADMIN');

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
            <div className="flex h-10 w-10 items-center justify-center rounded bg-brand-emerald-deep font-serif text-xl font-bold text-brand-gold shadow-sm transition-transform group-hover:scale-105">
              AC
            </div>
            <div className="flex flex-col">
              <span className="font-display text-2xl font-semibold tracking-tight text-brand-emerald-deep leading-none">
                All<span className="text-brand-gold font-normal">Chrono</span>
              </span>
              <span className="text-[9px] uppercase tracking-[0.25em] text-brand-stone font-semibold mt-1">
                Global Watch Infrastructure
              </span>
            </div>
          </Link>

          {/* Quick Search Bar */}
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
                  router.push('/');
                }}
                className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </form>

          {/* Nav Links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <Link
              href="/"
              className="text-brand-ink transition-colors hover:text-brand-emerald-deep font-medium"
            >
              Catalogue
            </Link>
            <Link
              href="/purchases"
              className="text-brand-ink transition-colors hover:text-brand-emerald-deep font-medium"
            >
              My Purchases
            </Link>
            {(!user || isSeller) && (
              <Link
                href="/seller"
                className="text-brand-ink transition-colors hover:text-brand-emerald-deep font-medium"
              >
                Seller Console
              </Link>
            )}
            {(!user || isAuthenticator) && (
              <Link
                href="/authenticator"
                className="text-brand-ink transition-colors hover:text-brand-emerald-deep font-medium"
              >
                Authenticator Portal
              </Link>
            )}
            <AdminNavLink />
            <AuthStatus />
          </nav>
        </div>
      </div>
    </header>
  );
}

