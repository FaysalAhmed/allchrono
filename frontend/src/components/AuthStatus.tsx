'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  api,
  ApiError,
  getAuthToken,
  clearStoredToken,
  onAuthChange,
} from '@/lib/api';
import type { AuthUser } from '@/lib/api';

export function AuthStatus() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    if (!getAuthToken()) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const me = await api.getMe();
      setUser(me);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearStoredToken();
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    return onAuthChange(loadUser);
  }, [loadUser]);

  function signOut() {
    clearStoredToken();
    setUser(null);
    router.push('/');
    router.refresh();
  }

  if (loading) {
    return <span className="text-sm text-slate-400">…</span>;
  }

  if (user) {
    const rolesText =
      user.roles && user.roles.length > 0 ? ` (${user.roles.join(', ')})` : '';

    return (
      <div className="flex items-center gap-3 bg-brand-paper px-3 py-1.5 rounded border border-[#EAEAEA]">
        <div className="flex h-7 w-7 items-center justify-center rounded bg-brand-emerald-deep text-brand-gold font-bold text-xs font-serif">
          {user.firstName ? user.firstName.charAt(0).toUpperCase() : 'U'}
        </div>
        <span className="text-sm text-brand-ink">
          Signed in as{' '}
          <span className="font-semibold text-brand-emerald-deep">
            {user.firstName} {user.lastName}
            <span className="text-brand-gold font-medium">{rolesText}</span>
          </span>
        </span>
        <button
          type="button"
          onClick={signOut}
          className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="rounded bg-brand-emerald-deep px-5 py-2 text-sm font-medium text-brand-ivory shadow-sm transition-colors hover:bg-brand-emerald-mid"
    >
      Sign in
    </Link>
  );
}
