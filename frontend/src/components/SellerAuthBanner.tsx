'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useLogin, useLogout } from '@/hooks/use-auth';

export function SellerAuthBanner() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const login = useLogin();
  const signOut = useLogout();
  const [error, setError] = useState<string | null>(null);

  const loginAsSeller = async () => {
    setError(null);
    try {
      await login.mutateAsync({
        email: 'seller@allchrono.dev',
        password: 'password123',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  const logout = () => {
    signOut();
    router.push('/login');
  };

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
            disabled={login.isPending}
            className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {login.isPending ? 'Authenticating...' : 'Sign In as Demo Seller'}
          </button>
        )}
      </div>

      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </div>
  );
}
