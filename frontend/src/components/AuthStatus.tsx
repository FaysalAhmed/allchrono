'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError, getAuthToken, clearStoredToken, onAuthChange } from '@/lib/api';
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
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-slate-600 sm:inline">
          Signed in as{' '}
          <span className="font-medium text-slate-900">
            {user.firstName} {user.lastName}
            <span className="hidden text-slate-500 font-normal md:inline">
              {rolesText}
            </span>
          </span>
        </span>
        <button
          type="button"
          onClick={signOut}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
    >
      Sign in
    </Link>
  );
}
