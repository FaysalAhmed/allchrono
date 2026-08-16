'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getAuthToken,
  getAuthUser,
  onAuthChange,
  clearStoredToken,
  AuthUser,
} from '@/lib/api';

export function RequireAuth({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: string[];
}) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checked, setChecked] = useState(false);

  const checkAuth = useCallback(() => {
    const token = getAuthToken();
    if (!token) {
      setChecked(false);
      router.replace('/login');
      return;
    }
    const currentUser = getAuthUser();
    setUser(currentUser);
    setChecked(true);
  }, [router]);

  useEffect(() => {
    checkAuth();
    return onAuthChange(checkAuth);
  }, [checkAuth]);

  if (!checked) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  if (allowedRoles && user) {
    const userRoles = user.roles ?? [];
    const hasRole = allowedRoles.some((role) => userRoles.includes(role));
    if (!hasRole) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-12 text-center">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-8 shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 mb-4">
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-amber-900">
              Access Restricted
            </h2>
            <p className="mt-2 text-sm text-amber-700">
              You are currently signed in as{' '}
              <span className="font-medium">
                {user.firstName} {user.lastName}
              </span>{' '}
              with role{' '}
              <span className="font-semibold">{userRoles.join(', ')}</span>.
              This console requires one of the following roles:{' '}
              <span className="font-semibold">{allowedRoles.join(', ')}</span>.
            </p>
            <div className="mt-6 flex justify-center gap-4">
              <Link
                href="/"
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-amber-700"
              >
                Back to Catalogue
              </Link>
              <button
                onClick={() => {
                  clearStoredToken();
                  window.location.href = '/login';
                }}
                className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50"
              >
                Sign In with Different Account
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
