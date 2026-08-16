'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useMe, useLogout, isUnauthorized } from '@/hooks/use-auth';

export function RequireRole({
  roles,
  children,
}: {
  roles: string[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  const signOut = useLogout();

  const { data: me, isLoading, error } = useMe();

  useEffect(() => {
    if (me) setUser(me);
  }, [me, setUser]);

  useEffect(() => {
    if (!token) {
      router.replace('/login');
    }
  }, [token, router]);

  useEffect(() => {
    if (error && isUnauthorized(error)) {
      signOut();
      router.replace('/login');
    }
  }, [error, router, signOut]);

  useEffect(() => {
    if (me && !me.roles.some((role) => roles.includes(role))) {
      router.replace('/');
    }
  }, [me, roles, router]);

  if (!token || (isLoading && !me) || (me && !me.roles.some((role) => roles.includes(role)))) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Checking access...
      </div>
    );
  }

  return <>{children}</>;
}
