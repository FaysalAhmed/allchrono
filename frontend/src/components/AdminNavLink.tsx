'use client';

import Link from 'next/link';
import { useAuthStore } from '@/store/auth-store';

export default function AdminNavLink() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = (user?.roles ?? []).includes('ADMIN');

  if (!isAdmin) {
    return null;
  }

  return (
    <Link
      href="/admin"
      className="text-slate-600 transition-colors hover:text-brand-600"
    >
      Admin Console
    </Link>
  );
}
