'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useMe, useLogout, isUnauthorized } from '@/hooks/use-auth';

export function AuthStatus() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const signOut = useLogout();

  const { data: me, isLoading, error } = useMe();

  useEffect(() => {
    if (me) setUser(me);
  }, [me, setUser]);

  useEffect(() => {
    if (error && isUnauthorized(error)) {
      signOut();
      router.push('/login');
    }
  }, [error, router, signOut]);

  function handleSignOut() {
    signOut();
    router.push('/');
    router.refresh();
  }

  if (token && isLoading && !user) {
    return <span className="text-sm text-slate-400">…</span>;
  }

  if (user) {
    const rolesText =
      user.roles && user.roles.length > 0 ? ` (${user.roles.join(', ')})` : '';

    return (
      <div className="flex items-center gap-3">
        <span className="text-sm text-slate-600">
          Signed in as{' '}
          <span className="font-medium text-slate-900">
            {user.firstName} {user.lastName}
            <span className="text-slate-500 font-normal">{rolesText}</span>
          </span>
        </span>
        <button
          type="button"
          onClick={handleSignOut}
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
