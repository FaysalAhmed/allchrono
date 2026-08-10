'use client';

import Link from 'next/link';
import { getAuthUser } from '@/lib/api';

export default function AdminNavLink() {
  const user = getAuthUser();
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
