'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, clearStoredToken, getAuthToken } from '@/lib/api';

export function RequireRole({
  roles,
  children,
}: {
  roles: string[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    async function check() {
      if (!getAuthToken()) {
        router.replace('/login');
        return;
      }
      try {
        const me = await api.getMe();
        if (me.roles.some((role) => roles.includes(role))) {
          setAllowed(true);
          return;
        }
        router.replace('/');
      } catch {
        clearStoredToken();
        router.replace('/login');
      }
    }
    void check();
  }, [router, roles]);

  if (allowed !== true) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Checking access...
      </div>
    );
  }

  return <>{children}</>;
}
