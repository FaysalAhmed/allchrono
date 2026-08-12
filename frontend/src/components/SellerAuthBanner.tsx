'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  api,
  getAuthToken,
  getAuthUser,
  setAuthToken,
  setAuthUser,
  clearStoredToken,
  onAuthChange,
  AuthUser,
} from '@/lib/api';

export function SellerAuthBanner({
  onAuthChange: onAuthChangeProp,
}: {
  onAuthChange?: () => void;
}) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loginAsSeller = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login('seller@allchrono.dev', 'password123');
      setAuthToken(res.token);
      setAuthUser(res.user);
      setUser(res.user);
      if (onAuthChangeProp) onAuthChangeProp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    clearStoredToken();
    setUser(null);
    router.push('/login');
    if (onAuthChangeProp) onAuthChangeProp();
  };

  const loadUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      return;
    }
    const cached = getAuthUser();
    if (cached) {
      setUser(cached);
      return;
    }
    try {
      const fresh = await api.me();
      setAuthUser(fresh);
      setUser(fresh);
    } catch {
      clearStoredToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    loadUser();
    return onAuthChange(() => {
      loadUser();
      if (onAuthChangeProp) onAuthChangeProp();
    });
  }, [loadUser, onAuthChangeProp]);

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-brand-200 bg-brand-50/50 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-semibold text-white">
          S
        </div>
        <div>
          <p className="text-sm font-medium text-slate-900">
            {user
              ? `${user.firstName} ${user.lastName} (${user.email})`
              : 'Not Logged In'}
          </p>
          <p className="text-xs text-slate-500">
            Seller Console &bull;{' '}
            {user
              ? 'Authenticated as SELLER'
              : 'Sign in to perform seller actions'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {user ? (
          <button
            onClick={logout}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Sign Out
          </button>
        ) : (
          <button
            onClick={loginAsSeller}
            disabled={loading}
            className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In as Demo Seller'}
          </button>
        )}
      </div>

      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </div>
  );
}
