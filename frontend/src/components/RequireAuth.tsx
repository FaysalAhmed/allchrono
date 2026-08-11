'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getAuthToken, onAuthChange } from '@/lib/api';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [authed, setAuthed] = useState<boolean | null>(null);

  const checkAuth = useCallback(() => {
    if (!getAuthToken()) {
      setAuthed(false);
      router.replace('/login');
      return;
    }
    setAuthed(true);
  }, [router]);

  useEffect(() => {
    checkAuth();
    return onAuthChange(checkAuth);
  }, [checkAuth]);

  if (!authed) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  return <>{children}</>;
}
